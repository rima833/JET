-- JUPLEX Engineering Technologies — Seed Service Explorer Metadata & 9 Quotation Templates
-- Migration 007: Service Categories, Process/FAQs/Synonyms, 9 Quotation Templates, Questions & Optional Pricing Rules

-- 1. Seed 4 official Service Categories
INSERT INTO public.service_categories (name, slug, short_description, image_url, icon, display_order, is_published)
VALUES
  (
    'IT and Computer Services',
    'technology-it-services',
    'Precision laptop and desktop diagnostics, hardware repairs, SSD/RAM upgrades, and reliable business IT support across Abuja.',
    '/images/service-it.svg',
    'Wrench',
    1,
    true
  ),
  (
    'Graphics and Multimedia',
    'graphics-multimedia',
    'Brand identity systems, logo design, marketing collateral, pitch decks, and corporate multimedia visual production.',
    '/images/service-graphics.svg',
    'Palette',
    2,
    true
  ),
  (
    'Printing and Customisation',
    'printing-customisation',
    'Wash-durable DTF transfers, custom T-shirts, sports jerseys, branded souvenirs, flyers, posters, banners, and signboards.',
    '/images/service-printing.svg',
    'Printer',
    3,
    true
  ),
  (
    'Digital Development',
    'digital-development',
    'Fast, secure corporate websites, database-backed web portals, internal dashboards, and custom software engineering.',
    '/images/service-digital.svg',
    'Code2',
    4,
    true
  )
ON CONFLICT (slug) DO NOTHING;

-- Link existing services to service_categories
UPDATE public.services s
SET category_id = sc.id
FROM public.service_categories sc
WHERE s.category_id IS NULL
  AND (
    (s.category = 'Technology & IT Services' AND sc.slug = 'technology-it-services')
    OR (s.category = 'Graphics & Multimedia' AND sc.slug = 'graphics-multimedia')
    OR (s.category = 'Printing & Customisation' AND sc.slug = 'printing-customisation')
    OR (s.category = 'Digital Development' AND sc.slug = 'digital-development')
  );

-- 2. Backfill Process Steps, Galleries, FAQs, Keywords & Natural-Language Synonyms on existing services
UPDATE public.services
SET
  process_steps = '[
    {"title": "Hardware & OS Diagnostics", "description": "Thorough fault isolation across motherboard, storage, battery, thermals, and software."},
    {"title": "Transparent Repair Quote", "description": "You receive a clear breakdown of parts and labour in NGN before any repair proceeds."},
    {"title": "Precision Repair & Servicing", "description": "Component replacement, thermal cleaning, OS tuning, and hardware upgrades performed cleanly."},
    {"title": "Burn-in Testing & Handover", "description": "Multi-point stability checks confirm your machine runs cool, fast, and reliably."}
  ]'::jsonb,
  gallery = '["/images/service-it.svg", "/images/hero-engineering.svg"]'::jsonb,
  faqs = '[
    {"question": "Do you diagnose the laptop before giving a final price?", "answer": "Yes. We inspect the fault first and issue an itemised quotation in NGN for your approval before carrying out repairs."},
    {"question": "Can you upgrade my slow laptop without losing my files?", "answer": "In most cases yes. We can clone or back up your existing data onto a fast NVMe or SATA SSD upgrade."}
  ]'::jsonb,
  keywords = '["computer repair", "laptop repair", "desktop repair", "pc maintenance", "ssd upgrade", "ram upgrade", "virus removal", "windows install", "screen replacement"]'::jsonb,
  synonyms = '["fix my laptop", "broken screen", "slow computer", "laptop not turning on", "overheating pc", "battery replacement", "blue screen", "format computer", "hardware troubleshooting"]'::jsonb
WHERE slug = 'computer-repair-and-maintenance';

UPDATE public.services
SET
  process_steps = '[
    {"title": "Infrastructure Assessment", "description": "Review of your workstations, shared printers, local network, and daily software bottlenecks."},
    {"title": "Structured Support Plan", "description": "Clear technical scope for one-off setup or recurring Abuja office IT support."},
    {"title": "Deployment & Hardening", "description": "Standardised PC configuration, network reliability fixes, and backup routines."},
    {"title": "Responsive Ongoing Assistance", "description": "Direct access to JUPLEX engineers for rapid issue resolution."}
  ]'::jsonb,
  gallery = '["/images/service-it.svg"]'::jsonb,
  faqs = '[
    {"question": "Do you offer on-site office IT support in Abuja?", "answer": "Yes. We support offices, schools, clinics, and studios across Abuja both on-site and remotely."},
    {"question": "Can you set up shared office printers and business email?", "answer": "Yes. Workstation provisioning, printer networking, and business software configuration are core parts of this service."}
  ]'::jsonb,
  keywords = '["it support", "office network", "workstation setup", "printer networking", "technical consulting", "business it"]'::jsonb,
  synonyms = '["office wifi issue", "setup company computers", "it technician abuja", "network troubleshooting", "office printer setup", "it maintenance retainer"]'::jsonb
WHERE slug = 'it-support-and-consulting';

UPDATE public.services
SET
  process_steps = '[
    {"title": "Brand Discovery", "description": "Understanding your audience, market positioning, and visual preferences."},
    {"title": "Concept Exploration", "description": "Presenting structured logo and visual identity directions with real-world mockups."},
    {"title": "Refinement & Calibration", "description": "Polishing typography, colour accuracy, and layout hierarchy for both web and print."},
    {"title": "Final Master Delivery", "description": "Supplying print-ready PDF, vector, and high-resolution digital brand kits."}
  ]'::jsonb,
  gallery = '["/images/service-graphics.svg"]'::jsonb,
  faqs = '[
    {"question": "Will I receive editable and print-ready files?", "answer": "Yes. Final deliverables include high-resolution PNG/JPG, vector formats, and CMYK print-ready PDFs."},
    {"question": "Can JUPLEX also print the designs you create?", "answer": "Yes. Our in-house printing division produces flyers, business cards, apparel, souvenirs, and signage seamlessly."}
  ]'::jsonb,
  keywords = '["logo design", "branding", "graphic design", "company profile", "business cards", "flyer design", "visual identity"]'::jsonb,
  synonyms = '["design a logo", "rebrand my business", "make a flyer design", "social media graphics", "pitch deck design", "packaging design", "letterhead"]'::jsonb
WHERE slug = 'branding-and-graphics-design';

UPDATE public.services
SET
  process_steps = '[
    {"title": "Creative Script & Storyboard", "description": "Aligning on key message, pacing, and display channels."},
    {"title": "Visual Asset Design", "description": "Crafting clean branded motion frames and presentation slides."},
    {"title": "Animation & Audio Polish", "description": "Smooth transitions, typography choreography, and aspect-ratio exports."},
    {"title": "Multi-Channel Delivery", "description": "Optimised files ready for conferences, social media, and LED screens."}
  ]'::jsonb,
  gallery = '["/images/service-graphics.svg"]'::jsonb,
  faqs = '[
    {"question": "What formats do you deliver multimedia projects in?", "answer": "We deliver MP4/MOV video exports sized for landscape screens, square feeds, or vertical reels, plus presentation decks."}
  ]'::jsonb,
  keywords = '["multimedia", "motion graphics", "presentation design", "promotional video", "event visuals"]'::jsonb,
  synonyms = '["animated promo", "conference slides", "product showcase video", "brand intro video", "digital screen loop"]'::jsonb
WHERE slug = 'multimedia-services';

UPDATE public.services
SET
  process_steps = '[
    {"title": "Artwork & Sizing Check", "description": "Confirming garment colours, size breakdown, crest placement, and high-resolution artwork."},
    {"title": "DTF Film Calibration", "description": "High-density colour and white-underbase printing calibrated for crisp edges."},
    {"title": "Precision Heat Transfer", "description": "Controlled temperature and pressure pressing for wash-durable flexibility."},
    {"title": "Quality Inspection & Packing", "description": "Every shirt and jersey is checked for alignment and finish before dispatch."}
  ]'::jsonb,
  gallery = '["/images/service-printing.svg"]'::jsonb,
  faqs = '[
    {"question": "Does DTF printing crack or fade after washing?", "answer": "Properly cured commercial DTF transfers stretch smoothly with fabric and resist cracking across repeated normal washes."},
    {"question": "Can you print individual player names and numbers on football jerseys?", "answer": "Yes. We customise full team kits with individual names, back numbers, crests, and sponsor logos."}
  ]'::jsonb,
  keywords = '["dtf printing", "t-shirt printing", "jersey customisation", "branded polo", "custom hoodies", "apparel printing"]'::jsonb,
  synonyms = '["print shirts", "football jersey names", "team jerseys abuja", "branded tshirts", "custom uniforms", "church event shirts", "heat press"]'::jsonb
WHERE slug = 'dtf-printing-and-apparel-customisation';

UPDATE public.services
SET
  process_steps = '[
    {"title": "Print Specification", "description": "Choosing paper weight, souvenir items, banner dimensions, and indoor/outdoor durability."},
    {"title": "Pre-Press Proofing", "description": "Checking bleed margins, resolution, and colour profiles prior to production."},
    {"title": "Commercial Production", "description": "High-resolution offset, digital, UV/souvenir, or wide-format printing."},
    {"title": "Finishing & Delivery", "description": "Trimming, lamination, grommets/stands, and tidy packaging for Abuja pickup or delivery."}
  ]'::jsonb,
  gallery = '["/images/service-printing.svg"]'::jsonb,
  faqs = '[
    {"question": "What types of souvenirs can JUPLEX brand?", "answer": "We brand mugs, notebooks, gift bags, pens, water bottles, keyholders, umbrellas, and executive corporate gift sets."},
    {"question": "Do you print outdoor shop signboards and roll-up banners?", "answer": "Yes. We produce weather-resistant signboards, flex banners, roll-up stands, and event backdrops."}
  ]'::jsonb,
  keywords = '["flyer printing", "poster printing", "souvenirs", "roll-up banners", "signboards", "large format printing", "branded mugs"]'::jsonb,
  synonyms = '["print flyers", "wedding souvenirs", "conference gift bags", "shop signboard", "event backdrop", "flex banner", "brochures"]'::jsonb
WHERE slug = 'commercial-printing-and-signage';

UPDATE public.services
SET
  process_steps = '[
    {"title": "Requirements & Architecture", "description": "Mapping user journeys, pages, CMS requirements, and integrations."},
    {"title": "UI/UX & Frontend Craft", "description": "Responsive, high-contrast layouts built for desktop and mobile speed."},
    {"title": "Backend, Database & SEO", "description": "Supabase/PostgreSQL workflows, forms, admin CMS, and technical SEO."},
    {"title": "Testing & Cloud Launch", "description": "Security review, performance tuning, deployment, and admin training."}
  ]'::jsonb,
  gallery = '["/images/service-digital.svg", "/images/hero-engineering.svg"]'::jsonb,
  faqs = '[
    {"question": "Will I be able to update website text and images myself?", "answer": "Yes. We build clean admin dashboards so your team can publish content without touching code."},
    {"question": "Can you deploy the website before I buy a custom domain?", "answer": "Yes. We can launch on a staging/cloud URL first and connect your custom domain whenever you purchase it."}
  ]'::jsonb,
  keywords = '["website development", "web design", "corporate website", "ecommerce", "web portal", "next.js", "admin cms"]'::jsonb,
  synonyms = '["build a website", "company website abuja", "online store", "landing page", "school portal", "booking website", "redesign website"]'::jsonb
WHERE slug = 'website-and-web-application-development';

UPDATE public.services
SET
  process_steps = '[
    {"title": "Workflow & Data Modelling", "description": "Analysing your manual bottlenecks, user roles, and database requirements."},
    {"title": "Iterative Engineering", "description": "Building modular APIs, secure authentication, and role-based interfaces."},
    {"title": "Automated QA & Security", "description": "Validating data access rules, edge cases, and multi-device responsiveness."},
    {"title": "Rollout & Technical Support", "description": "Staff onboarding, documentation, and structured post-launch maintenance."}
  ]'::jsonb,
  gallery = '["/images/service-digital.svg"]'::jsonb,
  faqs = '[
    {"question": "Can you build internal dashboards for inventory, billing, or staff tracking?", "answer": "Yes. We build tailored business software and internal portals designed specifically around your operational workflows."}
  ]'::jsonb,
  keywords = '["software development", "application development", "custom software", "business app", "internal dashboard", "api integration"]'::jsonb,
  synonyms = '["build an app", "mobile app", "inventory system", "management software", "crm system", "automate business process"]'::jsonb
WHERE slug = 'software-and-application-development';

-- 3. Seed ALL 9 Configurable Quotation Form Templates
INSERT INTO public.quotation_form_templates (name, slug, service_id, category_label, description, icon, is_active, display_order)
VALUES
  (
    'Computer Repairs & Maintenance',
    'computer-repairs-maintenance',
    (SELECT id FROM public.services WHERE slug = 'computer-repair-and-maintenance' LIMIT 1),
    'IT and Computer Services',
    'Hardware diagnostics, laptop/desktop repairs, component upgrades, and preventive maintenance.',
    'Wrench',
    true,
    1
  ),
  (
    'Graphics Design & Branding',
    'graphics-design',
    (SELECT id FROM public.services WHERE slug = 'branding-and-graphics-design' LIMIT 1),
    'Graphics and Multimedia',
    'Logo systems, brand identity kits, marketing collateral, social media kits, and print layouts.',
    'Palette',
    true,
    2
  ),
  (
    'DTF & Custom Printing',
    'dtf-custom-printing',
    (SELECT id FROM public.services WHERE slug = 'dtf-printing-and-apparel-customisation' LIMIT 1),
    'Printing and Customisation',
    'Direct-to-Film gang sheets, custom garment transfers, jerseys, and multi-colour fabric prints.',
    'Printer',
    true,
    3
  ),
  (
    'T-Shirt & Jersey Printing',
    't-shirt-printing',
    (SELECT id FROM public.services WHERE slug = 'dtf-printing-and-apparel-customisation' LIMIT 1),
    'Printing and Customisation',
    'Custom branded T-shirts, corporate polo shirts, hoodies, and personalised sports jerseys.',
    'Shirt',
    true,
    4
  ),
  (
    'Souvenirs & Corporate Branding',
    'souvenirs-branding',
    (SELECT id FROM public.services WHERE slug = 'commercial-printing-and-signage' LIMIT 1),
    'Printing and Customisation',
    'Branded mugs, notebooks, pens, gift bags, umbrellas, and event souvenir packages.',
    'Sparkles',
    true,
    5
  ),
  (
    'Flyer, Poster & Banner Printing',
    'flyer-poster-printing',
    (SELECT id FROM public.services WHERE slug = 'commercial-printing-and-signage' LIMIT 1),
    'Printing and Customisation',
    'High-resolution business flyers, posters, brochures, roll-up banners, and outdoor signboards.',
    'Layers',
    true,
    6
  ),
  (
    'Website Development',
    'website-development',
    (SELECT id FROM public.services WHERE slug = 'website-and-web-application-development' LIMIT 1),
    'Digital Development',
    'Corporate websites, e-commerce stores, portals, landing pages, and CMS-powered sites.',
    'Globe',
    true,
    7
  ),
  (
    'Application & Software Development',
    'application-development',
    (SELECT id FROM public.services WHERE slug = 'software-and-application-development' LIMIT 1),
    'Digital Development',
    'Custom web applications, business automation tools, internal dashboards, and APIs.',
    'Code2',
    true,
    8
  ),
  (
    'Other / Multi-Service Request',
    'other-services',
    NULL,
    'Custom Request',
    'Combine multiple JUPLEX services or describe a specialised engineering, IT, print, or media project.',
    'Cpu',
    true,
    9
  )
ON CONFLICT (slug) DO NOTHING;

-- 4. Seed Dynamic Service-Specific Questions for all 9 templates
-- Template 1: Computer Repairs & Maintenance
INSERT INTO public.quotation_form_questions (template_id, field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
SELECT t.id, q.field_key, q.label, q.field_type, q.placeholder, q.help_text, q.options::jsonb, q.is_required, q.display_order
FROM public.quotation_form_templates t
CROSS JOIN (VALUES
  ('device_type', 'Device Type', 'radio', NULL, 'Select the primary device needing attention', '[{"label":"Laptop","value":"laptop"},{"label":"Desktop PC","value":"desktop"},{"label":"Multiple Office PCs","value":"office_fleet"}]', true, 1),
  ('device_brand_model', 'Brand & Model', 'text', 'e.g. HP EliteBook 840 G7, Dell XPS 15', NULL, '[]', true, 2),
  ('quantity', 'Number of Devices', 'number', '1', 'How many computers need servicing?', '[]', true, 3),
  ('issue_categories', 'Issues / Services Needed', 'checkbox', NULL, 'Select all that apply', '[{"label":"Hardware Fault / Not Powering On","value":"hardware_fault"},{"label":"Screen / Keyboard / Battery Replacement","value":"part_replacement"},{"label":"Slow Performance / SSD & RAM Upgrade","value":"upgrade"},{"label":"OS Installation / Virus Removal","value":"os_software"},{"label":"Preventive Servicing & Thermal Cleaning","value":"maintenance"}]', true, 4),
  ('service_mode', 'Preferred Service Mode', 'select', NULL, NULL, '[{"label":"Drop-off in Abuja","value":"dropoff"},{"label":"On-site Visit (Abuja)","value":"onsite"},{"label":"Remote Troubleshooting","value":"remote"}]', true, 5)
) AS q(field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
WHERE t.slug = 'computer-repairs-maintenance'
ON CONFLICT (template_id, field_key) DO NOTHING;

-- Template 2: Graphics Design
INSERT INTO public.quotation_form_questions (template_id, field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
SELECT t.id, q.field_key, q.label, q.field_type, q.placeholder, q.help_text, q.options::jsonb, q.is_required, q.display_order
FROM public.quotation_form_templates t
CROSS JOIN (VALUES
  ('design_type', 'Primary Design Deliverable', 'select', NULL, NULL, '[{"label":"Logo & Brand Identity Kit","value":"brand_identity"},{"label":"Flyer / Poster / Brochure Design","value":"marketing_print"},{"label":"Company Profile / Pitch Deck","value":"company_profile"},{"label":"Social Media Graphics Package","value":"social_kit"},{"label":"Packaging & Label Design","value":"packaging"}]', true, 1),
  ('deliverables', 'Additional Assets Needed', 'checkbox', NULL, 'Select any extra design assets', '[{"label":"Business Card & Letterhead","value":"stationery"},{"label":"Brand Style Guide","value":"style_guide"},{"label":"Editable Source Files","value":"source_files"},{"label":"3D Brand Mockups","value":"mockups"}]', false, 2),
  ('brand_colors', 'Preferred Brand Colours / Style', 'text', 'e.g. Royal Blue, Gold, minimalist corporate look', NULL, '[]', false, 3),
  ('turnaround', 'Desired Turnaround Speed', 'radio', NULL, NULL, '[{"label":"Standard (3–5 business days)","value":"standard"},{"label":"Express (24–48 hours)","value":"express"}]', true, 4)
) AS q(field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
WHERE t.slug = 'graphics-design'
ON CONFLICT (template_id, field_key) DO NOTHING;

-- Template 3: DTF & Custom Printing
INSERT INTO public.quotation_form_questions (template_id, field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
SELECT t.id, q.field_key, q.label, q.field_type, q.placeholder, q.help_text, q.options::jsonb, q.is_required, q.display_order
FROM public.quotation_form_templates t
CROSS JOIN (VALUES
  ('print_type', 'DTF Service Type', 'radio', NULL, NULL, '[{"label":"DTF Transfers + Garment Pressing","value":"full_press"},{"label":"DTF Print Film Only (Gang Sheet)","value":"film_only"},{"label":"Logo / Crest Transfers","value":"logo_transfer"}]', true, 1),
  ('quantity', 'Quantity (Pieces / Sheets)', 'number', '20', 'Enter total units or gang sheet meters', '[]', true, 2),
  ('print_size', 'Primary Print Size', 'select', NULL, NULL, '[{"label":"Pocket / Chest Logo (A6)","value":"a6"},{"label":"Medium Front/Back (A4)","value":"a4"},{"label":"Large Full Graphic (A3)","value":"a3"},{"label":"Custom / Multiple Placements","value":"multi"}]', true, 3),
  ('artwork_ready', 'Artwork Readiness', 'radio', NULL, NULL, '[{"label":"Print-ready PNG/PDF available","value":"ready"},{"label":"Need JUPLEX to create or clean up artwork","value":"needs_design"}]', true, 4),
  ('artwork_file', 'Upload Artwork or Sample Reference (Optional)', 'file', NULL, 'PNG, PDF, JPG, ZIP up to 10 MB', '[]', false, 5)
) AS q(field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
WHERE t.slug = 'dtf-custom-printing'
ON CONFLICT (template_id, field_key) DO NOTHING;

-- Template 4: T-Shirt & Jersey Printing
INSERT INTO public.quotation_form_questions (template_id, field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
SELECT t.id, q.field_key, q.label, q.field_type, q.placeholder, q.help_text, q.options::jsonb, q.is_required, q.display_order
FROM public.quotation_form_templates t
CROSS JOIN (VALUES
  ('garment_type', 'Garment Type', 'select', NULL, NULL, '[{"label":"Round-Neck Cotton T-Shirt","value":"tshirt"},{"label":"Corporate Polo Shirt","value":"polo"},{"label":"Sports / Football Jersey","value":"jersey"},{"label":"Hoodie / Sweatshirt","value":"hoodie"}]', true, 1),
  ('supply_garments', 'Who Supplies the Garments?', 'radio', NULL, NULL, '[{"label":"JUPLEX supplies garments + printing","value":"juplex_supplies"},{"label":"Client supplies garments (printing only)","value":"client_supplies"}]', true, 2),
  ('quantity', 'Total Quantity of Shirts / Jerseys', 'number', '25', 'Bulk discounts apply on larger quantities', '[]', true, 3),
  ('print_locations', 'Print Placements', 'checkbox', NULL, 'Select all print positions', '[{"label":"Front Chest Logo","value":"front_logo"},{"label":"Full Front Design","value":"front_full"},{"label":"Back Print / Player Name & Number","value":"back_print"},{"label":"Sleeve Print","value":"sleeve"}]', true, 4),
  ('size_breakdown', 'Size Breakdown (S, M, L, XL, XXL)', 'text', 'e.g. 5M, 10L, 10XL', NULL, '[]', false, 5)
) AS q(field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
WHERE t.slug = 't-shirt-printing'
ON CONFLICT (template_id, field_key) DO NOTHING;

-- Template 5: Souvenirs & Branding
INSERT INTO public.quotation_form_questions (template_id, field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
SELECT t.id, q.field_key, q.label, q.field_type, q.placeholder, q.help_text, q.options::jsonb, q.is_required, q.display_order
FROM public.quotation_form_templates t
CROSS JOIN (VALUES
  ('souvenir_items', 'Souvenir Items to Brand', 'checkbox', NULL, 'Select all items required', '[{"label":"Branded Mugs / Flasks","value":"mugs"},{"label":"Hardcover Notebooks & Pens","value":"notebooks"},{"label":"Paper / Tote Gift Bags","value":"gift_bags"},{"label":"Branded Umbrellas","value":"umbrellas"},{"label":"Executive Corporate Gift Box","value":"gift_box"}]', true, 1),
  ('quantity', 'Quantity per Item / Total Packs', 'number', '50', NULL, '[]', true, 2),
  ('event_date', 'Event / Delivery Date', 'date', NULL, 'When do you need the branded souvenirs delivered?', '[]', false, 3),
  ('branding_style', 'Branding Finish', 'select', NULL, NULL, '[{"label":"Full-Colour UV / Sublimation Print","value":"full_color"},{"label":"Single-Colour Screen Print","value":"single_color"},{"label":"Engraving / Debossing","value":"engraving"}]', true, 4)
) AS q(field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
WHERE t.slug = 'souvenirs-branding'
ON CONFLICT (template_id, field_key) DO NOTHING;

-- Template 6: Flyer, Poster & Banner Printing
INSERT INTO public.quotation_form_questions (template_id, field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
SELECT t.id, q.field_key, q.label, q.field_type, q.placeholder, q.help_text, q.options::jsonb, q.is_required, q.display_order
FROM public.quotation_form_templates t
CROSS JOIN (VALUES
  ('print_product', 'Print Product', 'select', NULL, NULL, '[{"label":"A5 / A4 Business Flyers","value":"flyers"},{"label":"A3 / A2 Promotional Posters","value":"posters"},{"label":"Roll-Up Banner Stand (Complete)","value":"rollup_banner"},{"label":"Outdoor Flex Banner / Backdrop","value":"flex_banner"},{"label":"Shopfront Signboard","value":"signboard"}]', true, 1),
  ('quantity', 'Quantity', 'number', '200', 'Number of copies or banners', '[]', true, 2),
  ('print_sides', 'Print Sides / Finish', 'radio', NULL, NULL, '[{"label":"Single-Sided","value":"single"},{"label":"Double-Sided","value":"double"},{"label":"Laminated / Weatherproof Finish","value":"laminated"}]', true, 3),
  ('need_design', 'Do you need graphic design as well?', 'radio', NULL, NULL, '[{"label":"No — I have print-ready artwork","value":"no"},{"label":"Yes — Please design it for me","value":"yes"}]', true, 4)
) AS q(field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
WHERE t.slug = 'flyer-poster-printing'
ON CONFLICT (template_id, field_key) DO NOTHING;

-- Template 7: Website Development
INSERT INTO public.quotation_form_questions (template_id, field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
SELECT t.id, q.field_key, q.label, q.field_type, q.placeholder, q.help_text, q.options::jsonb, q.is_required, q.display_order
FROM public.quotation_form_templates t
CROSS JOIN (VALUES
  ('website_type', 'Website Category', 'select', NULL, NULL, '[{"label":"Corporate / Business Website","value":"corporate"},{"label":"E-Commerce / Online Store","value":"ecommerce"},{"label":"Institutional / School / NGO Portal","value":"portal"},{"label":"Landing Page / Campaign Site","value":"landing"},{"label":"Existing Website Redesign","value":"redesign"}]', true, 1),
  ('estimated_pages', 'Estimated Number of Pages', 'number', '6', 'Approximate pages (Home, About, Services, Contact, etc.)', '[]', true, 2),
  ('required_features', 'Key Features Required', 'checkbox', NULL, 'Select all capabilities you need', '[{"label":"Admin CMS Dashboard","value":"cms"},{"label":"Online Payments (Paystack / Flutterwave)","value":"payments"},{"label":"Quotation / Booking System","value":"booking"},{"label":"SEO Optimisation & Analytics","value":"seo"},{"label":"Blog / News Section","value":"blog"}]', true, 3),
  ('domain_hosting', 'Domain & Hosting Status', 'radio', NULL, NULL, '[{"label":"Already have a domain","value":"has_domain"},{"label":"Need guidance on domain & deployment","value":"needs_domain"}]', true, 4)
) AS q(field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
WHERE t.slug = 'website-development'
ON CONFLICT (template_id, field_key) DO NOTHING;

-- Template 8: Application Development
INSERT INTO public.quotation_form_questions (template_id, field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
SELECT t.id, q.field_key, q.label, q.field_type, q.placeholder, q.help_text, q.options::jsonb, q.is_required, q.display_order
FROM public.quotation_form_templates t
CROSS JOIN (VALUES
  ('platform', 'Target Platform', 'checkbox', NULL, 'Where should the application run?', '[{"label":"Web Application (Browser)","value":"web"},{"label":"Admin / Internal Dashboard","value":"dashboard"},{"label":"Mobile-First PWA / App","value":"mobile"},{"label":"API / Third-Party Integration","value":"api"}]', true, 1),
  ('user_roles', 'Expected User Roles', 'text', 'e.g. Admin, Staff, Customers, Managers', NULL, '[]', true, 2),
  ('core_modules', 'Core Modules Needed', 'checkbox', NULL, NULL, '[{"label":"Authentication & Role Access Control","value":"auth"},{"label":"Inventory / Order / Invoice Tracking","value":"operations"},{"label":"Real-Time Notifications & Reporting","value":"realtime"},{"label":"Document Upload & PDF Generation","value":"documents"}]', true, 3),
  ('target_launch', 'Target Launch Window', 'date', NULL, NULL, '[]', false, 4)
) AS q(field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
WHERE t.slug = 'application-development'
ON CONFLICT (template_id, field_key) DO NOTHING;

-- Template 9: Other Services
INSERT INTO public.quotation_form_questions (template_id, field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
SELECT t.id, q.field_key, q.label, q.field_type, q.placeholder, q.help_text, q.options::jsonb, q.is_required, q.display_order
FROM public.quotation_form_templates t
CROSS JOIN (VALUES
  ('service_areas', 'Relevant JUPLEX Divisions', 'checkbox', NULL, 'Select any areas involved in your project', '[{"label":"IT & Computer Engineering","value":"it"},{"label":"Graphics & Multimedia","value":"graphics"},{"label":"Printing & Customisation","value":"printing"},{"label":"Website / Software Engineering","value":"digital"}]', true, 1),
  ('project_scope_summary', 'Key Deliverables or Quantities', 'textarea', 'List what you need delivered, locations, or special technical constraints...', NULL, '[]', true, 2),
  ('target_date', 'Preferred Target Date (Optional)', 'date', NULL, NULL, '[]', false, 3)
) AS q(field_key, label, field_type, placeholder, help_text, options, is_required, display_order)
WHERE t.slug = 'other-services'
ON CONFLICT (template_id, field_key) DO NOTHING;

-- 5. Seed Optional Configurable NGN Pricing Rules (Admins can enable/disable or modify anytime)
INSERT INTO public.quotation_pricing_rules (
  template_id, service_id, is_enabled, currency, base_price, minimum_charge,
  quantity_field_key, unit_price, option_modifiers, quantity_discounts, formula_notes
)
SELECT
  t.id, t.service_id, r.is_enabled, 'NGN', r.base_price, r.minimum_charge,
  r.quantity_field_key, r.unit_price, r.option_modifiers::jsonb, r.quantity_discounts::jsonb, r.formula_notes
FROM public.quotation_form_templates t
JOIN (VALUES
  (
    't-shirt-printing', true, 5000::numeric, 15000::numeric, 'quantity', 5500::numeric,
    '{"garment_type":{"tshirt":0,"polo":2500,"jersey":2000,"hoodie":6500},"supply_garments":{"juplex_supplies":0,"client_supplies":-3000},"print_locations":{"back_print":1500,"sleeve":1000}}',
    '[{"min_qty":20,"discount_percent":8},{"min_qty":50,"discount_percent":15},{"min_qty":100,"discount_percent":22}]',
    'Automated NGN estimate based on garment type, print placement, and bulk quantity tier. Final official quote is confirmed by JUPLEX after artwork review.'
  ),
  (
    'dtf-custom-printing', true, 3000::numeric, 10000::numeric, 'quantity', 2200::numeric,
    '{"print_type":{"full_press":800,"film_only":0,"logo_transfer":-600},"print_size":{"a6":-500,"a4":0,"a3":1200,"multi":1800},"artwork_ready":{"needs_design":10000}}',
    '[{"min_qty":25,"discount_percent":10},{"min_qty":75,"discount_percent":18}]',
    'Automated NGN estimate for DTF transfer and pressing. Final quote confirmed after inspecting artwork dimensions.'
  ),
  (
    'website-development', true, 180000::numeric, 150000::numeric, 'estimated_pages', 15000::numeric,
    '{"website_type":{"corporate":0,"ecommerce":140000,"portal":180000,"landing":-60000,"redesign":-20000},"required_features":{"cms":65000,"payments":75000,"booking":85000,"seo":35000,"blog":25000}}',
    '[]',
    'Indicative NGN software engineering estimate based on selected site category, page count, and modules. Official quotation issued after technical scoping.'
  ),
  (
    'graphics-design', true, 25000::numeric, 15000::numeric, NULL, 0::numeric,
    '{"design_type":{"brand_identity":65000,"marketing_print":0,"company_profile":45000,"social_kit":35000,"packaging":40000},"deliverables":{"stationery":20000,"style_guide":25000,"source_files":15000,"mockups":10000},"turnaround":{"express":15000}}',
    '[]',
    'Indicative creative design estimate in NGN. Final official quotation confirmed after reviewing brief complexity.'
  )
) AS r(slug, is_enabled, base_price, minimum_charge, quantity_field_key, unit_price, option_modifiers, quantity_discounts, formula_notes)
  ON r.slug = t.slug
ON CONFLICT (template_id) DO NOTHING;
