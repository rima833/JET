-- Update JUPLEX official WhatsApp & secondary contact line to +234 706 056 7594
-- Removes deprecated +234 902 689 0175 from company_info settings

UPDATE public.site_settings
SET
  setting_value = jsonb_set(
    jsonb_set(
      setting_value,
      '{phone_secondary}',
      '"+234 706 056 7594"'::jsonb,
      true
    ),
    '{whatsapp_number}',
    '"2347060567594"'::jsonb,
    true
  ),
  updated_at = now()
WHERE setting_key = 'company_info';
