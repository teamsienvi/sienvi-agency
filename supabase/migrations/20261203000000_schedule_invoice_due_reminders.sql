-- Record production pg_cron schedule for daily invoice due & overdue reminders
-- Runs daily at 08:00 UTC (4:00 PM PHT) via Supabase pg_cron + pg_net

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sienvi-invoice-due-reminders') THEN
    PERFORM cron.unschedule('sienvi-invoice-due-reminders');
  END IF;
END $$;

SELECT cron.schedule(
  'sienvi-invoice-due-reminders',
  '0 8 * * *',
  $$
  SELECT net.http_post(
    url := 'https://jdodjbzypuiyhgrzuyzp.supabase.co/functions/v1/send-invoice-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-trigger', 'true'
    ),
    body := '{"source": "pg_cron_daily"}'::jsonb,
    timeout_milliseconds := 120000
  ) AS request_id;
  $$
);
