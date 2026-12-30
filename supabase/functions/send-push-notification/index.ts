import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as webpush from "https://esm.sh/web-push@3.6.6";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PushPayload {
  type: 'event_reminder' | 'new_member' | 'new_song' | 'announcement' | 'custom' | 'forum_post';
  title: string;
  body: string;
  icon?: string;
  url?: string;
  data?: Record<string, unknown>;
  targetUserIds?: string[];
  groupId?: string;
  senderId?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY')!;
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY')!;

    if (!vapidPublicKey || !vapidPrivateKey) {
      throw new Error('VAPID keys not configured');
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Validate request
    const payload: PushPayload = await req.json();
    if (!payload.title || !payload.body || !payload.type) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const token = authHeader.replace('Bearer ', '').trim();
    const isServiceRole = token === supabaseServiceKey;

    if (!isServiceRole) {
      const { data: { user }, error: authError } = await createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!)
        .auth.getUser(token);

      if (authError || !user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Allow users to send a test push only to themselves, or leaders/admins to send notifications
      const isSelfTest =
        Array.isArray(payload.targetUserIds) &&
        payload.targetUserIds.length === 1 &&
        payload.targetUserIds[0] === user.id;

      if (!isSelfTest) {
        const [{ data: roleData }, { data: groupLeaderData }] = await Promise.all([
          supabase
            .from('user_roles')
            .select('role')
            .eq('user_id', user.id)
            .in('role', ['admin', 'moderador', 'lider'])
            .limit(1),
          supabase
            .from('group_members')
            .select('group_id, role')
            .eq('user_id', user.id)
            .eq('status', 'approved')
            .in('role', ['admin', 'lider', 'moderador'])
        ]);

        const hasGlobalRole = Boolean(roleData && roleData.length > 0);
        const hasGroupRole = Boolean(groupLeaderData && groupLeaderData.length > 0);

        if (!hasGlobalRole && !hasGroupRole) {
          return new Response(JSON.stringify({ error: 'Forbidden: Insufficient permissions' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          });
        }

        // If not global admin/leader, scope targets to members of the caller's led groups
        if (!hasGlobalRole && hasGroupRole) {
          const ledGroupIds = groupLeaderData!.map((g) => g.group_id);
          const { data: groupMembers } = await supabase
            .from('group_members')
            .select('user_id')
            .in('group_id', ledGroupIds)
            .eq('status', 'approved');

          const allowedIds = new Set((groupMembers || []).map((m) => m.user_id));
          if (payload.targetUserIds && payload.targetUserIds.length > 0) {
            payload.targetUserIds = payload.targetUserIds.filter((id) => allowedIds.has(id));
          } else {
            payload.targetUserIds = Array.from(allowedIds);
          }

          if (payload.targetUserIds.length === 0) {
            return new Response(JSON.stringify({ success: true, sent: 0 }), {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
          }
        }
      }
    }

    // Enforce strict group isolation when groupId is provided (including service_role triggers)
    if (payload.groupId) {
      const { data: groupMembers } = await supabase
        .from('group_members')
        .select('user_id')
        .eq('group_id', payload.groupId)
        .eq('status', 'approved');

      const allowedIds = new Set(
        (groupMembers || [])
          .map((m) => m.user_id)
          .filter((id) => !payload.senderId || id !== payload.senderId)
      );

      if (payload.targetUserIds && payload.targetUserIds.length > 0) {
        payload.targetUserIds = payload.targetUserIds.filter((id) => allowedIds.has(id));
      } else {
        payload.targetUserIds = Array.from(allowedIds);
      }

      if (payload.targetUserIds.length === 0) {
        return new Response(JSON.stringify({ success: true, sent: 0 }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
    } else if (isServiceRole && (!Array.isArray(payload.targetUserIds) || payload.targetUserIds.length === 0)) {
      // Never broadcast globally when neither groupId nor targetUserIds is specified
      return new Response(JSON.stringify({ success: true, sent: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    webpush.setVapidDetails(
      'mailto:info@privilegiados.app',
      vapidPublicKey,
      vapidPrivateKey
    );

    let query = supabase.from('push_subscriptions').select('*');
    if (Array.isArray(payload.targetUserIds)) {
      if (payload.targetUserIds.length === 0) {
        return new Response(JSON.stringify({ success: true, sent: 0 }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      query = query.in('user_id', payload.targetUserIds);
    }

    const { data: subscriptions, error: subError } = await query;
    if (subError) throw subError;

    if (!subscriptions || subscriptions.length === 0) {
      return new Response(JSON.stringify({ success: true, sent: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const notificationPayload = JSON.stringify({
      title: payload.title,
      body: payload.body,
      icon: payload.icon || '/pwa-192x192.png',
      url: payload.url || '/',
      data: payload.data,
    });

    const results = await Promise.allSettled(
      subscriptions.map(async (sub) => {
        try {
          const pushSubscription = {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth
            }
          };
          await webpush.sendNotification(pushSubscription, notificationPayload);
          return { success: true, endpoint: sub.endpoint };
        } catch (error) {
          console.error(`Push failed for ${sub.endpoint}:`, error);
          if (error.statusCode === 404 || error.statusCode === 410) {
            return { success: false, endpoint: sub.endpoint, remove: true };
          }
          return { success: false, endpoint: sub.endpoint };
        }
      })
    );

    const successCount = results.filter(r => r.status === 'fulfilled' && r.value.success).length;
    const toRemove = results
      .filter(r => r.status === 'fulfilled' && !r.value.success && r.value.remove)
      .map(r => (r as PromiseFulfilledResult<{ endpoint: string }>).value.endpoint);

    if (toRemove.length > 0) {
      await supabase.from('push_subscriptions').delete().in('endpoint', toRemove);
    }

    await supabase.from('notification_logs').insert({
      type: payload.type,
      title: payload.title,
      body: payload.body,
      recipients_count: successCount
    });

    return new Response(
      JSON.stringify({ success: true, sent: successCount, total: subscriptions.length }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
