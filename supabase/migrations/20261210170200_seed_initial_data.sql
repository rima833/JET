-- JUPLEX Engineering Technologies - Seed Initial Official Configuration & Service Catalog
-- Migration 003: Site Settings, Core Services, and Clearly Labeled Capability Showcase Samples
-- NOTE: Testimonials are intentionally left empty until genuine verified client testimonials are added via Admin.

-- 1. Official JUPLEX site settings
INSERT INTO public.site_settings (setting_key, setting_value)
VALUES
  (
    'company_info',
    '{
      "company_name": "JUPLEX Engineering Technologies",
      "short_name": "JUPLEX",
      "tagline": "Engineering Technology. Powering Creativity. Building Digital Experiences.",
      "logo_url": "",
      "phone_primary": "+234 813 119 6746",
      "phone_secondary": "+234 902 689 0175",
      "email": "juplexcreation@gmail.com",
      "whatsapp_number": "2348131196746",
      "address": "Abuja, Federal Capital Territory, Nigeria",
      "city": "Abuja, Nigeria",
      "working_hours": "Mon – Sat: 8:00 AM – 6:00 PM (WAT)"
    }'::jsonb
  ),
  (
    'social_links',
    '{
      "facebook": "",
      "instagram": "",
      "linkedin": "",
      "twitter": ""
    }'::jsonb
  ),
  (
    'footer_info',
    '{
      "description": "JUPLEX Engineering Technologies delivers dependable IT engineering, creative multimedia, commercial printing, and custom digital software solutions in Abuja, Nigeria.",
      "copyright": "JUPLEX Engineering Technologies. All rights reserved."
    }'::jsonb
  ),
  (
    'seo_defaults',
    '{
      "default_title": "JUPLEX Engineering Technologies | IT, Printing & Digital Solutions in Abuja",
      "default_description": "JUPLEX Engineering Technologies in Abuja, Nigeria delivers computer engineering & IT support, graphics & branding, DTF & large-format printing, and custom web & software development.",
      "keywords": "JUPLEX Engineering Technologies, IT support Abuja, computer repair Abuja, DTF printing Abuja, web development Nigeria, branding and printing Abuja"
    }'::jsonb
  )
ON CONFLICT (setting_key) DO NOTHING;

-- 2. JUPLEX Services Catalog (aligned with official JUPLEX offerings)
INSERT INTO public.services (
  title,
  slug,
  category,
  short_description,
  full_description,
  image_url,
  icon,
  features,
  benefits,
  use_cases,
  is_featured,
  is_published,
  display_order,
  seo_title,
  seo_description
)
VALUES
  (
    'Computer Diagnostics, Repair & Maintenance',
    'computer-repair-and-maintenance',
    'Technology & IT Services',
    'Precision hardware troubleshooting, component-level repairs, OS restoration, and scheduled preventive maintenance for laptops and desktops.',
    'Keep your personal workstations and business computers operating at peak reliability. JUPLEX Engineering Technologies provides structured diagnostics, hardware troubleshooting, component replacement, thermal servicing, software recovery, and routine preventive maintenance for individuals, offices, and organisations across Abuja.',
    '/images/service-it.svg',
    'Wrench',
    '["Comprehensive hardware and software fault diagnostics", "Laptop and desktop screen, battery, storage, and memory upgrades", "Operating system installation, driver tuning, and malware removal", "Preventive dust servicing and thermal paste replacement", "Data backup planning and file recovery assistance"]'::jsonb,
    '["Minimises costly equipment downtime", "Extends the productive lifespan of office and personal computers", "Transparent diagnosis before repair work proceeds", "Reliable post-service functional checks"]'::jsonb,
    '["Corporate offices needing recurring workstation maintenance", "Professionals experiencing slow, overheating, or non-booting laptops", "Organisations upgrading legacy hard drives to SSDs and expanding RAM", "Students and creatives requiring dependable daily-driver machines"]'::jsonb,
    true,
    true,
    1,
    'Computer Repair & Maintenance in Abuja | JUPLEX Engineering Technologies',
    'Professional computer troubleshooting, laptop and desktop repair, and preventive IT maintenance in Abuja, Nigeria.'
  ),
  (
    'Business IT Support & Technical Consulting',
    'it-support-and-consulting',
    'Technology & IT Services',
    'Responsive technical support, office workstation setup, network troubleshooting, and practical technology advisory for growing teams.',
    'Modern teams rely on uninterrupted technology infrastructure. Our IT support service equips organisations in Abuja with dependable technical troubleshooting, new workstation provisioning, peripheral and printer networking, software configuration, and structured technical support tailored to daily operational needs.',
    '/images/service-it.svg',
    'Server',
    '["On-site and remote technical troubleshooting", "Office workstation, printer, and local network setup", "Business software deployment and email setup", "System security hygiene and backup advisory", "Hardware procurement guidance for office scaling"]'::jsonb,
    '["Single reliable technical partner for day-to-day IT issues", "Faster resolution without hiring a full internal IT department", "Clear documentation and practical recommendations", "Scales smoothly as your staff and equipment grow"]'::jsonb,
    '["Small and medium enterprises establishing new Abuja offices", "Schools, clinics, and studios maintaining shared printers and PCs", "Growing businesses standardising staff workstations and backups"]'::jsonb,
    false,
    true,
    2,
    'Business IT Support in Abuja | JUPLEX Engineering Technologies',
    'Dependable business IT support, workstation provisioning, and technical troubleshooting in Abuja, Nigeria.'
  ),
  (
    'Branding, Visual Identity & Graphics Design',
    'branding-and-graphics-design',
    'Graphics & Multimedia',
    'Cohesive visual identities, logo systems, marketing collateral, and print-ready graphic design built to elevate brand trust.',
    'First impressions determine whether customers trust your organisation. JUPLEX creates disciplined, high-contrast brand identities and graphic design assets—from foundational logo systems and brand guidelines to business stationery, social media kits, event collateral, and publication layouts ready for both digital and commercial print.',
    '/images/service-graphics.svg',
    'Palette',
    '["Custom brand identity systems and logo design", "Business cards, letterheads, company profiles, and pitch decks", "Social media campaign graphics and digital banners", "Print-ready layout preparation for flyers, brochures, and packaging", "Brand colour palettes, typography rules, and usage sheets"]'::jsonb,
    '["Consistent visual identity across print and digital touchpoints", "Print-calibrated files that reproduce accurately without colour surprises", "Clean, modern aesthetic that distinguishes your business from competitors", "Deliverables supplied in editable and high-resolution formats"]'::jsonb,
    '["New ventures launching a polished corporate brand", "Established companies refreshing outdated marketing visuals", "Event organisers requiring cohesive promotional graphics", "Retail and consumer brands developing packaging and stationery"]'::jsonb,
    true,
    true,
    3,
    'Branding & Graphics Design in Abuja | JUPLEX Engineering Technologies',
    'Professional corporate branding, visual identity, and commercial graphic design services in Abuja, Nigeria.'
  ),
  (
    'Multimedia Production & Creative Content',
    'multimedia-services',
    'Graphics & Multimedia',
    'Visual storytelling, motion graphics, promotional media assets, and digital presentation design tailored for modern audiences.',
    'Engage your audience across screens, conferences, and digital channels with structured multimedia production. We craft clean promotional motion assets, corporate presentation visuals, product showcases, and social media visual packages that communicate technical and commercial value with clarity.',
    '/images/service-graphics.svg',
    'Film',
    '["Short-form promotional motion graphics and brand bumpers", "Digital product and service explainer visuals", "Corporate event screen loops and conference slide decks", "Multi-format social media visual packages", "Audio-visual asset preparation for web and display screens"]'::jsonb,
    '["Higher audience engagement on digital and event channels", "Clear communication of complex products or services", "Aligned with your brand typography and colour standards", "Optimised aspect ratios for web, mobile, and large displays"]'::jsonb,
    '["Product launches and corporate announcements", "Conferences, seminars, and institutional presentations", "Businesses running digital awareness campaigns"]'::jsonb,
    false,
    true,
    4,
    'Multimedia Services in Abuja | JUPLEX Engineering Technologies',
    'Creative multimedia design, motion visuals, and presentation production by JUPLEX Engineering Technologies.'
  ),
  (
    'DTF Printing, Apparel & Jersey Customisation',
    'dtf-printing-and-apparel-customisation',
    'Printing & Customisation',
    'Vibrant, wash-durable Direct-to-Film (DTF) transfers, custom T-shirts, corporate polo branding, and precision team jersey customisation.',
    'Bring crisp, long-lasting artwork onto garments of any colour or fabric blend. JUPLEX delivers commercial-grade DTF printing, custom T-shirt production, logo branding for corporate uniforms, and full name-and-number jersey customisation for sports teams, schools, churches, and corporate events.',
    '/images/service-printing.svg',
    'Shirt',
    '["High-definition Direct-to-Film (DTF) colour printing", "Custom T-shirts, polo shirts, hoodies, and staff uniforms", "Sports jersey customisation with player names, numbers, and crests", "Logo printing for corporate events and promotional campaigns", "Single-sample proofing and bulk order production"]'::jsonb,
    '["Sharp detail and vivid colour accuracy even on dark fabrics", "Flexible, crack-resistant finish designed for repeated washing", "Suitable for both small custom batches and large event runs", "Consistent alignment and quality inspection on every garment"]'::jsonb,
    '["Football clubs, academies, and tournament jersey sets", "Corporate retreats, staff uniforms, and brand activations", "Conferences, alumni reunions, and community events", "Fashion entrepreneurs producing branded apparel lines"]'::jsonb,
    true,
    true,
    5,
    'DTF Printing & Jersey Customisation in Abuja | JUPLEX',
    'High-durability DTF printing, custom T-shirts, logo apparel, and sports jersey customisation in Abuja, Nigeria.'
  ),
  (
    'Commercial Print, Souvenirs & Large-Format Signage',
    'commercial-printing-and-signage',
    'Printing & Customisation',
    'High-resolution flyers, posters, branded corporate souvenirs, roll-up banners, signboards, and weather-resistant large-format printing.',
    'Command physical visibility with crisp commercial print and signage. We produce business flyers, event posters, bespoke branded souvenirs (mugs, notebooks, pens, gift sets), flex and roll-up banners, directional signboards, and large-format displays engineered for sharp colour fidelity and outdoor durability.',
    '/images/service-printing.svg',
    'Printer',
    '["Flyer, brochure, and high-resolution poster printing", "Branded corporate and event souvenirs production", "Roll-up banners, X-banners, and backdrop stands", "Shopfront signboards, directional signs, and vinyl wraps", "Large-format indoor and outdoor display printing"]'::jsonb,
    '["High-contrast, sharp output that represents your brand professionally", "Durable inks and substrates selected for indoor or Abuja outdoor use", "End-to-end workflow from graphic layout to finished physical product", "Reliable turnaround scheduling for time-sensitive events"]'::jsonb,
    '["Retail stores and offices installing signboards and window branding", "Weddings, AGMs, and corporate conferences ordering branded souvenirs", "Marketing teams printing flyers, posters, and exhibition backdrops"]'::jsonb,
    false,
    true,
    6,
    'Large-Format Printing, Banners & Souvenirs in Abuja | JUPLEX',
    'Flyers, posters, branded souvenirs, banners, signboards, and large-format printing in Abuja, Nigeria.'
  ),
  (
    'Website & Web Application Development',
    'website-and-web-application-development',
    'Digital Development',
    'Fast, secure, mobile-responsive corporate websites, custom portals, e-commerce platforms, and full-stack web applications.',
    'Transform your digital presence into a reliable growth engine. JUPLEX engineers modern websites and full-stack web applications using current web standards—combining responsive interfaces, clean content management, database-backed workflows, strong SEO foundations, and security best practices.',
    '/images/service-digital.svg',
    'Globe',
    '["Responsive corporate and institutional website development", "Custom full-stack web applications and client portals", "Admin content management dashboards and form automation", "Technical SEO structure, performance tuning, and analytics readiness", "Secure authentication, database architecture, and cloud deployment"]'::jsonb,
    '["Fast page loads on desktop and Nigerian mobile networks", "Manage your own content without relying on code edits", "Built with modern security and data protection practices", "Designed to convert visitors into enquiries and quote requests"]'::jsonb,
    '["Businesses needing a credible, lead-generating corporate website", "Organisations digitising quotation, booking, or onboarding workflows", "Startups launching MVPs and customer-facing web platforms"]'::jsonb,
    true,
    true,
    7,
    'Website & Web App Development in Abuja | JUPLEX Engineering Technologies',
    'Modern corporate websites and custom full-stack web applications engineered in Abuja, Nigeria.'
  ),
  (
    'Custom Software & Application Engineering',
    'software-and-application-development',
    'Digital Development',
    'Tailored business software, workflow automation tools, internal dashboards, and scalable application systems built around your operations.',
    'When off-the-shelf tools create operational bottlenecks, custom software delivers clarity and control. We design and engineer reliable software applications, internal management systems, reporting dashboards, and API integrations structured around how your organisation actually works.',
    '/images/service-digital.svg',
    'Code2',
    '["Custom business management and operations software", "Role-based internal dashboards and reporting systems", "Third-party API, email, and payment workflow integrations", "Database schema design and legacy data migration", "Ongoing technical documentation, testing, and support"]'::jsonb,
    '["Eliminates repetitive manual spreadsheets and fragmented tools", "Role-based access controls protect sensitive operational records", "Maintainable, modular codebase ready for future expansion", "Built collaboratively with clear milestones and testing"]'::jsonb,
    '["Companies automating inventory, invoicing, or client tracking", "Institutions requiring tailored staff portals and reporting", "Teams connecting existing business services through custom APIs"]'::jsonb,
    false,
    true,
    8,
    'Custom Software Development in Abuja | JUPLEX Engineering Technologies',
    'Tailored software engineering, internal portals, and business workflow applications in Abuja, Nigeria.'
  )
ON CONFLICT (slug) DO NOTHING;

-- 3. Clearly labeled Sample Capability Showcase items (is_sample = true)
-- Administrators can unpublish/delete these and publish verified JUPLEX client projects from /admin/portfolio.
INSERT INTO public.projects (
  title,
  slug,
  category,
  description,
  cover_image,
  gallery,
  completion_date,
  is_sample,
  is_featured,
  is_published
)
VALUES
  (
    'Enterprise Workstation Diagnostics & Office IT Rollout (Sample Showcase)',
    'sample-office-workstation-rollout',
    'Technology & IT Services',
    'Illustrative capability showcase demonstrating JUPLEX''s structured workflow for multi-workstation hardware diagnostics, SSD/memory performance upgrades, OS standardisation, and local printer networking. Replace with verified JUPLEX client engagements via the Admin Portfolio manager.',
    '/images/service-it.svg',
    '["/images/service-it.svg", "/images/hero-engineering.svg"]'::jsonb,
    NULL,
    true,
    true,
    true
  ),
  (
    'Corporate Identity & Print Collateral System (Sample Showcase)',
    'sample-corporate-identity-system',
    'Graphics & Multimedia',
    'Illustrative capability showcase highlighting JUPLEX''s visual identity design standards—combining clean geometric brand marks, colour systems, business stationery, and print-ready marketing collateral. Administrators can replace this showcase with completed JUPLEX client projects.',
    '/images/service-graphics.svg',
    '["/images/service-graphics.svg"]'::jsonb,
    NULL,
    true,
    true,
    true
  ),
  (
    'DTF Team Jerseys, Branded Apparel & Event Signage Suite (Sample Showcase)',
    'sample-dtf-apparel-and-signage',
    'Printing & Customisation',
    'Illustrative capability showcase demonstrating high-definition Direct-to-Film (DTF) garment transfers, custom jersey numbering, branded souvenirs, and large-format roll-up displays produced to commercial print standards. Replace with genuine production photography from Admin.',
    '/images/service-printing.svg',
    '["/images/service-printing.svg"]'::jsonb,
    NULL,
    true,
    true,
    true
  ),
  (
    'Full-Stack Business Portal & Quotation Platform (Sample Showcase)',
    'sample-business-portal-platform',
    'Digital Development',
    'Illustrative capability showcase representing JUPLEX''s modern web engineering architecture—featuring responsive corporate interfaces, real-time quotation workflows, role-based administration dashboards, and PostgreSQL cloud backends.',
    '/images/service-digital.svg',
    '["/images/service-digital.svg", "/images/hero-engineering.svg"]'::jsonb,
    NULL,
    true,
    true,
    true
  )
ON CONFLICT (slug) DO NOTHING;
