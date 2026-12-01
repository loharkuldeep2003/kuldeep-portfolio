'use strict';

/**
 * Dependency-free JSON datastore with versioned migrations.
 * Data lives in data/db.json and is written atomically.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const SCHEMA_VERSION = 1;

function uid(prefix = '') {
  return `${prefix}${crypto.randomUUID()}`;
}

const PROJECT_SEED = [
  {
    "slug": "bmw-m-performance",
    "tags": [
      "Automotive",
      "Art Direction",
      "Typography",
      "3D Poster"
    ],
    "year": "2026",
    "cover": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/bmw-m-performance-cover.jpg",
    "facts": [
      {
        "label": "Top speed spec",
        "value": "303 km/h"
      },
      {
        "label": "Campaign suite",
        "value": "3 Posters"
      },
      {
        "label": "Master resolution",
        "value": "4K UHD"
      }
    ],
    "order": 1,
    "title": "BMW ///M Performance",
    "client": "BMW Motorrad & BMW M GmbH",
    "status": "published",
    "gallery": [
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/bmw-m4-spec.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/bmw-s1000rr-superbike.jpg"
    ],
    "outcome": "Delivered an iconic visual set that established an authoritative, high-prestige tone for track and luxury enthusiasts.",
    "approach": "Leveraged dynamic contrast lighting, deep dramatic shadows with the iconic equine heritage metaphor, and sharp Swiss-inspired typographic spec sheets showcasing 210 HP and 303 km/h capabilities.",
    "archived": false,
    "category": "Automotive & 3D Visualization",
    "coverAlt": "BMW M Performance car in studio lighting with majestic horse shadow backdrop",
    "seoTitle": "BMW M Performance Series — Art Direction & Posters | Kuldeep Malviya",
    "services": [
      "creative-direction",
      "graphic-design",
      "3d-visualization"
    ],
    "subtitle": "Automotive Art Direction & Superbike Series",
    "challenge": "Create an aggressive yet refined visual identity for the BMW M series that captures raw horsepower, precision engineering, and aerodynamic mastery across print and digital display.",
    "deliverables": [
      "Automotive Art Direction",
      "Technical Spec Posters",
      "Visual Metaphor Concepting",
      "Social Campaign Assets"
    ],
    "seoDescription": "Automotive art direction and technical spec design for BMW M-Performance and BMW S1000RR by Kuldeep Malviya.",
    "shortDescription": "Cinematic art direction, high-octane typography, and technical spec posters for BMW M-Performance and S1000RR superbike."
  },
  {
    "slug": "emeliex-studio-narratives",
    "tags": [
      "Creative Direction",
      "Storytelling",
      "Surreal 3D",
      "Campaign"
    ],
    "year": "2025",
    "cover": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-peacock-cover.jpg",
    "facts": [
      {
        "label": "Narrative series",
        "value": "8 Pieces"
      },
      {
        "label": "Social engagement",
        "value": "Viral"
      },
      {
        "label": "Custom art direction",
        "value": "Bespoke"
      }
    ],
    "order": 2,
    "title": "Emeliex Studio Narratives",
    "client": "Emeliex Studio",
    "status": "published",
    "gallery": [
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-motivation-rooster.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-confidence-cat.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-outgrown-snake.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-carrying-donkey.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-becoming-chrysalis.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-door-opened.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-multitasking-octopus.jpg"
    ],
    "outcome": "Generated viral social reach and positioned the studio as a thought leader in high-concept creative direction.",
    "approach": "Developed a surreal visual storytelling suite utilizing symbolic animal representations (rooster alarms for discipline, snake shedding skin for growth, peacock standing out, donkey burdened by past) paired with bold editorial serif typography.",
    "archived": false,
    "category": "Creative Direction & Storytelling",
    "coverAlt": "Different Gets Noticed — Vibrant chromatic peacock standing out from monochrome flock",
    "seoTitle": "Emeliex Studio Brand Campaign — Kuldeep Malviya",
    "services": [
      "creative-direction",
      "graphic-design"
    ],
    "subtitle": "Philosophical Metaphor Brand Campaign",
    "challenge": "A creative studio needed a campaign that went beyond generic marketing platitudes to spark deep engagement and brand resonance among visionary founders and creatives.",
    "deliverables": [
      "Campaign Concept & Strategy",
      "Surreal Metaphor 3D Compositions",
      "Copywriting & Typography System",
      "Full Social Suite"
    ],
    "seoDescription": "Philosophical visual storytelling and creative direction for Emeliex Studio by Kuldeep Malviya.",
    "shortDescription": "Thought-provoking editorial advertising campaign translating profound growth and psychological insights into unforgettable visual metaphors."
  },
  {
    "slug": "techvint-growth-campaign",
    "tags": [
      "Advertising",
      "Brand Strategy",
      "CGI Manipulation",
      "Social Media"
    ],
    "year": "2025",
    "cover": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/techvint-kingfisher.jpg",
    "facts": [
      {
        "label": "Metaphor concepts",
        "value": "3 Apex"
      },
      {
        "label": "Channel ready",
        "value": "Omni"
      },
      {
        "label": "Campaign performance",
        "value": "High ROI"
      }
    ],
    "order": 3,
    "title": "Techvint Digital",
    "client": "Techvint Digital",
    "status": "published",
    "gallery": [
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/techvint-shark.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/techvint-octopus.jpg"
    ],
    "outcome": "Boosted client acquisition with a memorable campaign that converted passive attention into active client meetings.",
    "approach": "Built an impactful tripartite campaign: Kingfisher for pinpoint timing, Great White Shark for relentless momentum, and Giant Octopus for multi-channel control.",
    "archived": false,
    "category": "Brand Advertising",
    "coverAlt": "Techvint — Timing is Everything kingfisher plunging into clear water",
    "seoTitle": "Techvint Brand Campaign — Kuldeep Malviya",
    "services": [
      "creative-direction",
      "graphic-design"
    ],
    "subtitle": "Predatory Growth & Digital Evolution Campaign",
    "challenge": "Techvint wanted to stand out in a saturated digital marketing sector by communicating uncompromising performance, rapid agility, and omni-channel dominance.",
    "deliverables": [
      "Brand Metaphor Suite",
      "Digital Ad Creative System",
      "High-Contrast Commercial Compositions"
    ],
    "seoDescription": "Commercial advertising design and visual strategy for Techvint Digital by Kuldeep Malviya.",
    "shortDescription": "Bold, aggressive growth campaign contrasting relentless aquatic predators with digital market domination."
  },
  {
    "slug": "kross-kube-attention",
    "title": "Kross Kube — Attention Finds Value",
    "subtitle": "Brand Campaign & High-Impact Creative Strategy",
    "client": "Kross Kube Agency",
    "category": "Brand Campaign & Strategy",
    "year": "2025",
    "shortDescription": "Striking scarlet visual campaign demonstrating how true market leadership cuts through digital noise with genuine value.",
    "challenge": "Differentiate an innovative media house with a bold visual metaphor that critiques empty digital spam and highlights substantial craft.",
    "approach": "Constructed a rich crimson studio composition featuring a glowing diamond lightbulb under a magnifying glass, illuminating a rushing crowd of social icons.",
    "deliverables": [
      "Key Visual Art Direction",
      "Brand Strategy Metaphor",
      "High-Impact Social & Print Campaign"
    ],
    "outcome": "Positioned the brand as an indispensable partner for companies seeking quality over vanity metrics.",
    "tags": [
      "Creative Strategy",
      "Key Visual",
      "Advertising",
      "Art Direction"
    ],
    "cover": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/kross-kube-diamond.jpg",
    "coverAlt": "Kross Kube — Attention Finds Value glowing diamond lightbulb with magnifying glass",
    "gallery": [],
    "services": [
      "creative-direction",
      "graphic-design"
    ],
    "facts": [
      {
        "value": "High Impact",
        "label": "Brand resonance"
      },
      {
        "value": "Scarlet Palette",
        "label": "Visual tone"
      },
      {
        "value": "Strategy First",
        "label": "Core philosophy"
      }
    ],
    "seoTitle": "Kross Kube Brand Campaign — Kuldeep Malviya",
    "seoDescription": "Brand campaign and key visual art direction for Kross Kube by Kuldeep Malviya.",
    "status": "published",
    "order": 4,
    "archived": false
  },
  {
    "slug": "hit-their-final-farewell",
    "tags": [
      "Advertising",
      "3D Characters",
      "Humour",
      "Key Visual"
    ],
    "year": "2026",
    "cover": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/hit-final-farewell.jpg",
    "facts": [
      {
        "label": "Brand recall impact",
        "value": "100%"
      },
      {
        "label": "Custom 3D models",
        "value": "9 Characters"
      },
      {
        "label": "Creative execution",
        "value": "Cannes Style"
      }
    ],
    "order": 5,
    "title": "Godrej HIT — \"Their Final Farewell\"",
    "client": "Godrej HIT",
    "status": "published",
    "gallery": [],
    "outcome": "Earned widespread industry recognition for creative storytelling and memorable brand recall.",
    "approach": "Modeled an intricate 3D funeral cortege featuring mournful mosquito mourners carrying a departed insect on a bamboo bier, complete with a framed portrait and floral garlands.",
    "archived": false,
    "category": "Creative Advertising",
    "coverAlt": "HIT — Their Final Farewell humorous mosquito funeral procession print ad",
    "seoTitle": "Godrej HIT \"Their Final Farewell\" Ad Campaign — Kuldeep Malviya",
    "services": [
      "creative-direction",
      "3d-visualization",
      "graphic-design"
    ],
    "subtitle": "Humorous 3D Character & Advertising Campaign",
    "challenge": "Reinvent pesticide advertising into witty, memorable, scroll-stopping entertainment that communicates absolute eradication effectiveness without being graphic.",
    "deliverables": [
      "3D Character Concepting & Rigging",
      "Storyboarding & Art Direction",
      "Print & Billboard Master Artwork"
    ],
    "seoDescription": "Humorous 3D character design and creative print advertising for Godrej HIT by Kuldeep Malviya.",
    "shortDescription": "Award-caliber humorous print advertisement depicting a full mosquito funeral procession with emotional comedic precision."
  },
  {
    "slug": "apsara-write-your-legacy",
    "tags": [
      "Architecture",
      "Surreal 3D",
      "Stationery",
      "Key Visual"
    ],
    "year": "2025",
    "cover": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/apsara-write-your-legacy.jpg",
    "facts": [
      {
        "label": "Scale rendering",
        "value": "Architectural"
      },
      {
        "label": "Ultra high resolution",
        "value": "300 DPI"
      },
      {
        "label": "Legacy narrative",
        "value": "Brand Hero"
      }
    ],
    "order": 6,
    "title": "Apsara — \"Write Your Legacy\"",
    "client": "Hindustan Pencils / Apsara",
    "status": "published",
    "gallery": [],
    "outcome": "A celebrated brand visual that reinforced Apsara as the foundation of every designer, architect, and dreamer.",
    "approach": "Engineered a hyper-detailed architectural composite where the spire of the Eiffel Tower seamlessly morphs into a freshly sharpened Apsara pencil, complete with paper airplanes and sketched blueprints.",
    "archived": false,
    "category": "Brand Campaign",
    "coverAlt": "Apsara Write Your Legacy pencil transformed into Eiffel Tower in Paris",
    "seoTitle": "Apsara \"Write Your Legacy\" Campaign — Kuldeep Malviya",
    "services": [
      "creative-direction",
      "3d-visualization"
    ],
    "subtitle": "Surreal Architectural 3D Campaign",
    "challenge": "Elevate an everyday stationery staple into an iconic instrument of world-changing creativity and architectural imagination.",
    "deliverables": [
      "Surreal CGI Art Direction",
      "Brand Campaign Key Visual",
      "Large Format Out-of-Home Graphics"
    ],
    "seoDescription": "Surreal 3D architectural campaign art direction for Apsara Pencils by Kuldeep Malviya.",
    "shortDescription": "Surreal architectural key visual transforming a single graphite pencil into the majestic Eiffel Tower rising from a Parisian cityscape."
  },
  {
    "slug": "cupido-fine-jewels",
    "tags": [
      "Haute Joaillerie",
      "Luxury",
      "Diamonds",
      "Editorial"
    ],
    "year": "2026",
    "cover": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/cupido-jewelry-giraffe.jpg",
    "facts": [
      {
        "label": "Precious collection",
        "value": "Silver 925"
      },
      {
        "label": "Fur & gem refraction",
        "value": "CGI Animal"
      },
      {
        "label": "Editorial tone",
        "value": "Vogue Style"
      }
    ],
    "order": 7,
    "title": "Cupido & High Jewellery",
    "client": "Cupido Luxury Jewels",
    "status": "published",
    "gallery": [
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/cupido-jewelry-goose.jpg"
    ],
    "outcome": "Elevated the atelier into contemporary high-art luxury publications and private client collections.",
    "approach": "Combined soft pastel luxury color palettes with unexpected surreal wildlife subjects (blush-pink giraffe wearing diamond pave chokers, pure white goose with sapphire heart pendant) and immaculate gemstone lighting.",
    "archived": false,
    "category": "Luxury 3D & Product Art Direction",
    "coverAlt": "Cupido Luxury Jewels choker necklace on pink feathered giraffe",
    "seoTitle": "Cupido High Jewellery Campaign — Kuldeep Malviya",
    "services": [
      "creative-direction",
      "3d-visualization"
    ],
    "subtitle": "Surreal Haute Joaillerie Visual Series",
    "challenge": "Create an avant-garde editorial campaign for an ultra-luxury jewelry atelier that stands out from standard studio model photography in luxury glossies.",
    "deliverables": [
      "Luxury Editorial Art Direction",
      "Surreal High-Fashion Stills",
      "Jewelry Rendering & Retouching"
    ],
    "seoDescription": "Surreal haute joaillerie campaign and luxury product art direction by Kuldeep Malviya.",
    "shortDescription": "Dreamlike luxury campaign intertwining delicate haute joaillerie choker diamond necklaces with ethereal wildlife portraiture."
  },
  {
    "slug": "morphiaas-digital",
    "tags": [
      "Branding",
      "Digital Agency",
      "Colour Theory",
      "Positioning"
    ],
    "year": "2025",
    "cover": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/morphiaas-chameleon.jpg",
    "facts": [
      {
        "label": "Chroma palette",
        "value": "Full Spectrum"
      },
      {
        "label": "Master key visual",
        "value": "Agency Hero"
      },
      {
        "label": "Editorial lighting",
        "value": "High Contrast"
      }
    ],
    "order": 8,
    "title": "Morphiaas Digital Marketing",
    "client": "Morphiaas Digital Agency",
    "status": "published",
    "gallery": [],
    "outcome": "Helped Morphiaas win major retainer enterprise contracts within 60 days of rollout.",
    "approach": "Crafted a stark depth-of-field scene placing a multi-hued rainbow chameleon directly in focus while monochrome competitors fade into blurred background obscurity.",
    "archived": false,
    "category": "Agency Branding",
    "coverAlt": "Morphiaas — Blending In Is Expensive chromatic rainbow chameleon",
    "seoTitle": "Morphiaas Digital Agency Campaign — Kuldeep Malviya",
    "services": [
      "creative-direction",
      "identity-systems"
    ],
    "subtitle": "Visual Identity & \"Standing Out\" Key Visual",
    "challenge": "Provide a boutique marketing firm with an unforgettable visual identity and key visual representing disruptive market positioning.",
    "deliverables": [
      "Agency Positioning Key Visual",
      "Social Media Acquisition Ad Set",
      "Brand Pitch Presentation Assets"
    ],
    "seoDescription": "Brand strategy key visual and advertising art direction for Morphiaas Digital by Kuldeep Malviya.",
    "shortDescription": "High-impact agency campaign articulating why blending into competitor noise is costly, anchored by a vivid chromatic chameleon."
  },
  {
    "slug": "thegrafx-brand-systems",
    "tags": [
      "Swiss Design",
      "Typography",
      "Minimalism",
      "Modernism"
    ],
    "year": "2024",
    "cover": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/thegrafx-design-builds-brands.jpg",
    "facts": [
      {
        "label": "Modular Swiss grid",
        "value": "12-Column"
      },
      {
        "label": "Geometric precision",
        "value": "Bauhaus"
      },
      {
        "label": "Publication suite",
        "value": "Editorial"
      }
    ],
    "order": 9,
    "title": "Thegrafx Studio",
    "client": "Thegrafx Design Studio",
    "status": "published",
    "gallery": [
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/thegrafx-dieter-rams.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/thegrafx-warp-gradients.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/thegrafx-discern-poster.jpg"
    ],
    "outcome": "Adopted as the definitive design manifesto across studio publications and print exhibitions.",
    "approach": "Constructed an asymmetric modular baseline grid featuring classic Eames seating, Bauhaus geometry, warm terracotta accents, and stark structural typography.",
    "archived": false,
    "category": "Graphic & Editorial Design",
    "coverAlt": "Thegrafx Design That Builds Brands modernist layout with Eames chair",
    "seoTitle": "Thegrafx Swiss Typography & Editorial — Kuldeep Malviya",
    "services": [
      "graphic-design",
      "identity-systems"
    ],
    "subtitle": "Swiss Grid Typography & Modernist Layouts",
    "challenge": "Formulate an exacting editorial design language paying homage to international typographic style, Dieter Rams functionalism, and mid-century aesthetic purity.",
    "deliverables": [
      "Swiss Baseline Grid System",
      "Editorial Lookbook Posters",
      "Minimalist Identity Guidelines"
    ],
    "seoDescription": "Swiss modernist grid systems, typography, and publication layout for Thegrafx by Kuldeep Malviya.",
    "shortDescription": "Strict Swiss modernist grid architecture, bauhaus color accents, and functionalist furniture typography system."
  },
  {
    "slug": "creative-agency-campaigns",
    "tags": [
      "Social Media",
      "3D Metaphors",
      "Ad Campaigns",
      "Performance Marketing"
    ],
    "year": "2025",
    "cover": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/medialoop-ant-elephant.jpg",
    "facts": [
      {
        "label": "Clients featured",
        "value": "12+ Brands"
      },
      {
        "label": "High engagement",
        "value": "Thumb-Stop"
      },
      {
        "label": "Performance focus",
        "value": "Commercial"
      }
    ],
    "order": 10,
    "title": "Performance Agency Campaigns",
    "client": "MediaLoop, KN DigiTech, Spice Route, Adverra, Artsy",
    "status": "published",
    "gallery": [
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/kndigitech-thirsty-crow.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/spiceroute-astronaut.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/teemikemedia-tortoise.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/adverra-blue-pawn.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/artsy-packaging-wrench.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/brand-digitals-shark.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/marketing-go-sharpener.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/cliply-fish-water.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/crea8iv-media-chain.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/vikapri-chess-robot.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/udeena-armchair.jpg",
      "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/orobert-3d-character.jpg"
    ],
    "outcome": "Generated hundreds of thousands of organic impressions and transformed brand engagement across Instagram and LinkedIn.",
    "approach": "Engineered unforgettable physical metaphors: tiny ant deadlifting an African elephant (MediaLoop), wrench bending the word \"Can't\" into \"Can\" (Artsy), astronaut working from space (Spice Route), and bold chess piece breakouts (Adverra).",
    "archived": false,
    "category": "Advertising & Social Campaigns",
    "coverAlt": "MediaLoop Tech — Size Does Not Define Impact ant lifting elephant",
    "seoTitle": "Commercial Advertising & Social Campaigns — Kuldeep Malviya",
    "services": [
      "graphic-design",
      "creative-direction",
      "digital-design"
    ],
    "subtitle": "Commercial Advertising & 3D Metaphor Suite",
    "challenge": "Create an expansive roster of hyper-engaging visual campaigns for emerging tech and service brands requiring instant thumb-stopping social performance.",
    "deliverables": [
      "12+ Social Advertising Concepts",
      "3D Metaphor Scene Construction",
      "Multi-Platform Ad Copywriting",
      "Conversion-Optimized Templates"
    ],
    "seoDescription": "Commercial social campaigns, advertising key visuals, and 3D metaphors by Kuldeep Malviya.",
    "shortDescription": "Comprehensive portfolio of commercial social creatives, viral hooks, and high-conversion visual metaphors across tech, logistics, and digital services."
  }
];

const MEDIA_SEED = [
  {
    "id": "med_a528260c9c7bfc5e",
    "filename": "bmw-m-performance-cover.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/bmw-m-performance-cover.jpg",
    "storagePath": "portfolio-media-v2/projects/bmw-m-performance-cover.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "BMW ///M Performance — Cover Artwork",
    "collection": "BMW ///M Performance",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_fce5bd9f4bf25908",
    "filename": "bmw-m4-spec.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/bmw-m4-spec.jpg",
    "storagePath": "portfolio-media-v2/projects/bmw-m4-spec.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "BMW ///M Performance — Visual Artwork (bmw m4 spec)",
    "collection": "BMW ///M Performance",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_056a143aafa1a88b",
    "filename": "bmw-s1000rr-superbike.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/bmw-s1000rr-superbike.jpg",
    "storagePath": "portfolio-media-v2/projects/bmw-s1000rr-superbike.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "BMW ///M Performance — Visual Artwork (bmw s1000rr superbike)",
    "collection": "BMW ///M Performance",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_11de9191737ae81f",
    "filename": "emeliex-peacock-cover.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-peacock-cover.jpg",
    "storagePath": "portfolio-media-v2/projects/emeliex-peacock-cover.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Emeliex Studio Narratives — Cover Artwork",
    "collection": "Emeliex Studio Narratives",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_50d40fd560be3a6d",
    "filename": "emeliex-motivation-rooster.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-motivation-rooster.jpg",
    "storagePath": "portfolio-media-v2/projects/emeliex-motivation-rooster.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Emeliex Studio Narratives — Visual Artwork (emeliex motivation rooster)",
    "collection": "Emeliex Studio Narratives",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_76657ffdcef10b00",
    "filename": "emeliex-confidence-cat.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-confidence-cat.jpg",
    "storagePath": "portfolio-media-v2/projects/emeliex-confidence-cat.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Emeliex Studio Narratives — Visual Artwork (emeliex confidence cat)",
    "collection": "Emeliex Studio Narratives",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_2bbf51213788e003",
    "filename": "emeliex-outgrown-snake.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-outgrown-snake.jpg",
    "storagePath": "portfolio-media-v2/projects/emeliex-outgrown-snake.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Emeliex Studio Narratives — Visual Artwork (emeliex outgrown snake)",
    "collection": "Emeliex Studio Narratives",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_216bf68771ddd658",
    "filename": "emeliex-carrying-donkey.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-carrying-donkey.jpg",
    "storagePath": "portfolio-media-v2/projects/emeliex-carrying-donkey.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Emeliex Studio Narratives — Visual Artwork (emeliex carrying donkey)",
    "collection": "Emeliex Studio Narratives",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_0129ee6f1347d0f8",
    "filename": "emeliex-becoming-chrysalis.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-becoming-chrysalis.jpg",
    "storagePath": "portfolio-media-v2/projects/emeliex-becoming-chrysalis.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Emeliex Studio Narratives — Visual Artwork (emeliex becoming chrysalis)",
    "collection": "Emeliex Studio Narratives",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_3b3df0d9cf6dce5b",
    "filename": "emeliex-door-opened.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-door-opened.jpg",
    "storagePath": "portfolio-media-v2/projects/emeliex-door-opened.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Emeliex Studio Narratives — Visual Artwork (emeliex door opened)",
    "collection": "Emeliex Studio Narratives",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_4b3f2b36913f1849",
    "filename": "emeliex-multitasking-octopus.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/emeliex-multitasking-octopus.jpg",
    "storagePath": "portfolio-media-v2/projects/emeliex-multitasking-octopus.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Emeliex Studio Narratives — Visual Artwork (emeliex multitasking octopus)",
    "collection": "Emeliex Studio Narratives",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_968439d84374c0e1",
    "filename": "techvint-kingfisher.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/techvint-kingfisher.jpg",
    "storagePath": "portfolio-media-v2/projects/techvint-kingfisher.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Techvint Digital — Cover Artwork",
    "collection": "Techvint Digital",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_4edf8e4f4e1c352f",
    "filename": "techvint-shark.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/techvint-shark.jpg",
    "storagePath": "portfolio-media-v2/projects/techvint-shark.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Techvint Digital — Visual Artwork (techvint shark)",
    "collection": "Techvint Digital",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_ddba6b718bd78634",
    "filename": "techvint-octopus.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/techvint-octopus.jpg",
    "storagePath": "portfolio-media-v2/projects/techvint-octopus.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Techvint Digital — Visual Artwork (techvint octopus)",
    "collection": "Techvint Digital",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_5e29b9497920ac89",
    "filename": "kross-kube-diamond.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/kross-kube-diamond.jpg",
    "storagePath": "portfolio-media-v2/projects/kross-kube-diamond.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Kross Kube — Attention Finds Value — Cover Artwork",
    "collection": "Kross Kube — Attention Finds Value",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_07ab25a58d783e92",
    "filename": "hit-final-farewell.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/hit-final-farewell.jpg",
    "storagePath": "portfolio-media-v2/projects/hit-final-farewell.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Godrej HIT — \"Their Final Farewell\" — Cover Artwork",
    "collection": "Godrej HIT — \"Their Final Farewell\"",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_4e08ca7e58f0873b",
    "filename": "apsara-write-your-legacy.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/apsara-write-your-legacy.jpg",
    "storagePath": "portfolio-media-v2/projects/apsara-write-your-legacy.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Apsara — \"Write Your Legacy\" — Cover Artwork",
    "collection": "Apsara — \"Write Your Legacy\"",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_750459850586fb5f",
    "filename": "cupido-jewelry-giraffe.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/cupido-jewelry-giraffe.jpg",
    "storagePath": "portfolio-media-v2/projects/cupido-jewelry-giraffe.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Cupido & High Jewellery — Cover Artwork",
    "collection": "Cupido & High Jewellery",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_9643c4ce65c8c9d4",
    "filename": "cupido-jewelry-goose.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/cupido-jewelry-goose.jpg",
    "storagePath": "portfolio-media-v2/projects/cupido-jewelry-goose.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Cupido & High Jewellery — Visual Artwork (cupido jewelry goose)",
    "collection": "Cupido & High Jewellery",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_9698546752e7948c",
    "filename": "morphiaas-chameleon.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/morphiaas-chameleon.jpg",
    "storagePath": "portfolio-media-v2/projects/morphiaas-chameleon.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Morphiaas Digital Marketing — Cover Artwork",
    "collection": "Morphiaas Digital Marketing",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_3cd2283b9eaa6ba5",
    "filename": "thegrafx-design-builds-brands.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/thegrafx-design-builds-brands.jpg",
    "storagePath": "portfolio-media-v2/projects/thegrafx-design-builds-brands.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Thegrafx Studio — Cover Artwork",
    "collection": "Thegrafx Studio",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_d77ac5e415169426",
    "filename": "thegrafx-dieter-rams.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/thegrafx-dieter-rams.jpg",
    "storagePath": "portfolio-media-v2/projects/thegrafx-dieter-rams.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Thegrafx Studio — Visual Artwork (thegrafx dieter rams)",
    "collection": "Thegrafx Studio",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_c9a84a8fc27ad9b9",
    "filename": "thegrafx-warp-gradients.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/thegrafx-warp-gradients.jpg",
    "storagePath": "portfolio-media-v2/projects/thegrafx-warp-gradients.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Thegrafx Studio — Visual Artwork (thegrafx warp gradients)",
    "collection": "Thegrafx Studio",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_c733e19874a980e7",
    "filename": "thegrafx-discern-poster.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/thegrafx-discern-poster.jpg",
    "storagePath": "portfolio-media-v2/projects/thegrafx-discern-poster.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Thegrafx Studio — Visual Artwork (thegrafx discern poster)",
    "collection": "Thegrafx Studio",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_bcec3b93f7f212e5",
    "filename": "medialoop-ant-elephant.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/medialoop-ant-elephant.jpg",
    "storagePath": "portfolio-media-v2/projects/medialoop-ant-elephant.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Performance Agency Campaigns — Cover Artwork",
    "collection": "Performance Agency Campaigns",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_1886a8b0ac5257d7",
    "filename": "kndigitech-thirsty-crow.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/kndigitech-thirsty-crow.jpg",
    "storagePath": "portfolio-media-v2/projects/kndigitech-thirsty-crow.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Performance Agency Campaigns — Visual Artwork (kndigitech thirsty crow)",
    "collection": "Performance Agency Campaigns",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_bf830dbc660cd189",
    "filename": "spiceroute-astronaut.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/spiceroute-astronaut.jpg",
    "storagePath": "portfolio-media-v2/projects/spiceroute-astronaut.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Performance Agency Campaigns — Visual Artwork (spiceroute astronaut)",
    "collection": "Performance Agency Campaigns",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_614caef15868c2b8",
    "filename": "teemikemedia-tortoise.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/teemikemedia-tortoise.jpg",
    "storagePath": "portfolio-media-v2/projects/teemikemedia-tortoise.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Performance Agency Campaigns — Visual Artwork (teemikemedia tortoise)",
    "collection": "Performance Agency Campaigns",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_a0ea456b6f0c85af",
    "filename": "adverra-blue-pawn.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/adverra-blue-pawn.jpg",
    "storagePath": "portfolio-media-v2/projects/adverra-blue-pawn.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Performance Agency Campaigns — Visual Artwork (adverra blue pawn)",
    "collection": "Performance Agency Campaigns",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_ca50d3cdbdda7a02",
    "filename": "artsy-packaging-wrench.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/artsy-packaging-wrench.jpg",
    "storagePath": "portfolio-media-v2/projects/artsy-packaging-wrench.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Performance Agency Campaigns — Visual Artwork (artsy packaging wrench)",
    "collection": "Performance Agency Campaigns",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_0140fffd609d5999",
    "filename": "brand-digitals-shark.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/brand-digitals-shark.jpg",
    "storagePath": "portfolio-media-v2/projects/brand-digitals-shark.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Performance Agency Campaigns — Visual Artwork (brand digitals shark)",
    "collection": "Performance Agency Campaigns",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_e5c6c3fa78f06ed0",
    "filename": "marketing-go-sharpener.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/marketing-go-sharpener.jpg",
    "storagePath": "portfolio-media-v2/projects/marketing-go-sharpener.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Performance Agency Campaigns — Visual Artwork (marketing go sharpener)",
    "collection": "Performance Agency Campaigns",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_c5310ef324bd12a7",
    "filename": "cliply-fish-water.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/cliply-fish-water.jpg",
    "storagePath": "portfolio-media-v2/projects/cliply-fish-water.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Performance Agency Campaigns — Visual Artwork (cliply fish water)",
    "collection": "Performance Agency Campaigns",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_f04aa56ac8b8d396",
    "filename": "crea8iv-media-chain.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/crea8iv-media-chain.jpg",
    "storagePath": "portfolio-media-v2/projects/crea8iv-media-chain.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Performance Agency Campaigns — Visual Artwork (crea8iv media chain)",
    "collection": "Performance Agency Campaigns",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_9147a32e2725008e",
    "filename": "vikapri-chess-robot.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/vikapri-chess-robot.jpg",
    "storagePath": "portfolio-media-v2/projects/vikapri-chess-robot.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Performance Agency Campaigns — Visual Artwork (vikapri chess robot)",
    "collection": "Performance Agency Campaigns",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_689ec044fc344e09",
    "filename": "udeena-armchair.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/udeena-armchair.jpg",
    "storagePath": "portfolio-media-v2/projects/udeena-armchair.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Performance Agency Campaigns — Visual Artwork (udeena armchair)",
    "collection": "Performance Agency Campaigns",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_911e77e2a79a63dc",
    "filename": "orobert-3d-character.jpg",
    "url": "https://tsgaulbcdsdlzrkzxowm.supabase.co/storage/v1/object/public/portfolio-media/portfolio-media-v2/projects/orobert-3d-character.jpg",
    "storagePath": "portfolio-media-v2/projects/orobert-3d-character.jpg",
    "mime": "image/jpeg",
    "kind": "image",
    "size": 150000,
    "alt": "Performance Agency Campaigns — Visual Artwork (orobert 3d character)",
    "collection": "Performance Agency Campaigns",
    "playback": null,
    "createdAt": "2026-11-30T10:00:00.000Z",
    "updatedAt": "2026-11-30T10:00:00.000Z"
  },
  {
    "id": "med_d0e77468-a2f6-47d6-8e48-f2d3413c1bf2",
    "filename": "mwz4ncwg-f80521749d680a84.jpg",
    "url": "/uploads/mwz4ncwg-f80521749d680a84.jpg",
    "mime": "image/jpeg",
    "size": 217679,
    "alt": "",
    "collection": "",
    "createdAt": "2026-11-27T15:19:29.298Z",
    "updatedAt": "2026-11-27T15:19:29.298Z"
  },
  {
    "id": "med_075dc3fa-51f3-43bb-9d00-d3dd9e4a7167",
    "filename": "mwz4mg9o-c59766115157e565.png",
    "url": "/uploads/mwz4mg9o-c59766115157e565.png",
    "mime": "image/png",
    "size": 652915,
    "alt": "",
    "collection": "",
    "createdAt": "2026-11-27T15:18:47.005Z",
    "updatedAt": "2026-11-27T15:18:47.005Z"
  }
];

const SERVICE_SEED = [
  {
    slug: 'identity-systems',
    name: 'Identity Systems',
    summary: 'Logos, typography, colour and guidelines built as one scalable system.',
    description:
      'Brand identity work that starts with positioning and ends with a system your team can actually use. Marks, type scales, colour, layout rules and asset libraries are designed together so every touchpoint feels like the same brand.',
    included: ['Logo and mark system', 'Typography and colour system', 'Brand guidelines', 'Asset library and templates'],
    idealFor: 'Founders and teams launching or repositioning a brand that needs to scale across print and digital.',
    process: [
      { title: 'Discover & audit', description: 'Understand the business, audience and existing visual equity.' },
      { title: 'Strategy & positioning', description: 'Define the direction and the story the identity has to carry.' },
      { title: 'Design & exploration', description: 'Explore marks, type and colour as a connected system.' },
      { title: 'Refinement & systems', description: 'Test the system across real touchpoints and document the rules.' },
      { title: 'Delivery & handover', description: 'Deliver files, guidelines and a clean handoff.' }
    ],
    relatedProjects: ['mo-zone-naturals'],
    cover: 'assets/projects/mo-zone.jpg',
    coverAlt: 'MO Zone Naturals identity and packaging system',
    priceLabel: 'Request a quote',
    ctaLabel: 'Start a project',
    ctaHref: '/#contact',
    seoTitle: 'Brand Identity Systems — Kuldeep Malviya',
    seoDescription: 'Identity design, logo systems, typography, colour and brand guidelines by Kuldeep Malviya.',
    status: 'published',
    order: 1,
    archived: false
  },
  {
    slug: 'digital-design',
    name: 'Digital Design',
    summary: 'Websites, product interfaces and responsive design systems.',
    description:
      'Web and interface design built around clarity: structure first, then visual language, then responsive behaviour. Deliverables are documented so development handoff stays predictable.',
    included: ['UX structure and flows', 'UI design', 'Responsive page systems', 'Design-to-development handoff'],
    idealFor: 'Businesses that need a clearer website, product interface or a reusable responsive system.',
    process: [
      { title: 'Audit & structure', description: 'Map content, journeys and the pages that matter most.' },
      { title: 'Wireframe direction', description: 'Settle hierarchy and layout before visual detail.' },
      { title: 'Interface design', description: 'Design the visual system and key screens.' },
      { title: 'Responsive build-out', description: 'Define tablet and mobile behaviour for every component.' },
      { title: 'Handoff', description: 'Deliver components, states and documentation.' }
    ],
    relatedProjects: ['terrax-pumps', 'organic-food'],
    cover: 'assets/projects/terrax.jpg',
    coverAlt: 'TERRAX Pumps industrial web platform layout',
    priceLabel: 'Request a quote',
    ctaLabel: 'Start a project',
    ctaHref: '/#contact',
    seoTitle: 'Web & UI/UX Design — Kuldeep Malviya',
    seoDescription: 'Responsive website and interface design, UX structure and design systems by Kuldeep Malviya.',
    status: 'published',
    order: 2,
    archived: false
  },
  {
    slug: 'packaging-print',
    name: 'Packaging & Print',
    summary: 'Dielines, label systems and production-ready artwork.',
    description:
      'Packaging and print design prepared properly for production: correct dielines, print-ready artwork, material notes and clear specifications so what ships matches what was designed.',
    included: ['Packaging design', 'Dielines', 'Label systems', 'Pre-press and print specification'],
    idealFor: 'Consumer brands moving from concept to shelf, or teams preparing a print run.',
    process: [
      { title: 'Brief & constraints', description: 'Understand format, material and production limits.' },
      { title: 'Structure', description: 'Define the dieline, hierarchy and information layout.' },
      { title: 'Artwork', description: 'Design the final visual treatment across variants.' },
      { title: 'Pre-press', description: 'Prepare print-ready files and specifications.' },
      { title: 'Production support', description: 'Review proofs and answer printer queries.' }
    ],
    relatedProjects: ['mo-zone-naturals'],
    cover: 'assets/projects/mo-zone.jpg',
    coverAlt: 'MO Zone Naturals packaging and label system',
    priceLabel: 'Request a quote',
    ctaLabel: 'Start a project',
    ctaHref: '/#contact',
    seoTitle: 'Packaging & Print Design — Kuldeep Malviya',
    seoDescription: 'Packaging design, dielines, label systems and print-ready artwork by Kuldeep Malviya.',
    status: 'published',
    order: 3,
    archived: false
  },
  {
    slug: '3d-visualization',
    name: '3D Product Visualization',
    summary: 'Product worlds, material studies and lighting built for campaigns.',
    description:
      '3D visualisation for products that need to look real before they exist. Models, materials, lighting and camera sets are built as a repeatable scene so campaign imagery stays consistent.',
    included: ['3D modelling', 'Lighting and materials', 'Product renders', 'Camera and scene sets'],
    idealFor: 'Product brands that need campaign or catalogue imagery without a full photo production.',
    process: [
      { title: 'Reference & direction', description: 'Agree the look, materials and shot list.' },
      { title: 'Blockout', description: 'Model and frame the product before surfacing.' },
      { title: 'Materials & light', description: 'Build surfaces and lighting that read correctly.' },
      { title: 'Review renders', description: 'Refine against the agreed shot list.' },
      { title: 'Final delivery', description: 'Deliver final renders at agreed resolutions.' }
    ],
    relatedProjects: ['noire', 'aurix-headphones'],
    cover: 'assets/projects/noire.jpg',
    coverAlt: 'Noiré fragrance bottle 3D render with dark lighting',
    priceLabel: 'Request a quote',
    ctaLabel: 'Start a project',
    ctaHref: '/#contact',
    seoTitle: '3D Product Visualization — Kuldeep Malviya',
    seoDescription: '3D product visualisation, materials, lighting and render direction by Kuldeep Malviya.',
    status: 'published',
    order: 4,
    archived: false
  },
  {
    slug: 'creative-direction',
    name: 'Creative Direction',
    summary: 'One clear visual language across campaign, brand and product.',
    description:
      'Creative direction that keeps a project coherent: concept, references, art direction and a defined visual language that everyone can work from.',
    included: ['Concept development', 'Campaign direction', 'Visual language', 'Creative strategy'],
    idealFor: 'Projects with multiple contributors that need a single, consistent visual point of view.',
    process: [
      { title: 'Immersion', description: 'Understand the brand, market and ambition.' },
      { title: 'Concept', description: 'Define the central idea and references.' },
      { title: 'Direction', description: 'Set art direction for imagery, type and layout.' },
      { title: 'Guiding production', description: 'Direct execution so the idea survives delivery.' },
      { title: 'Final review', description: 'Check consistency across every output.' }
    ],
    relatedProjects: ['vlare-fashion', 'creative-journal'],
    cover: 'assets/projects/vlare.jpg',
    coverAlt: 'VLAIRE Fashion editorial art direction',
    priceLabel: 'Request a quote',
    ctaLabel: 'Start a project',
    ctaHref: '/#contact',
    seoTitle: 'Creative Direction — Kuldeep Malviya',
    seoDescription: 'Creative direction, art direction and visual language for brands and campaigns.',
    status: 'published',
    order: 5,
    archived: false
  },
  {
    slug: 'graphic-design',
    name: 'Graphic & Editorial Design',
    summary: 'Layout systems, publications and day-to-day brand design.',
    description:
      'Graphic design for publications, editorial layouts and brand collateral. The focus is a reusable layout system rather than one-off artwork, so future issues and pages stay consistent.',
    included: ['Editorial layout systems', 'Publication templates', 'Brand collateral', 'Typography direction'],
    idealFor: 'Publishers, studios and brands producing recurring editorial or marketing material.',
    process: [
      { title: 'Content audit', description: 'Review the content types the system must support.' },
      { title: 'Grid & type', description: 'Set the grid, hierarchy and typographic rules.' },
      { title: 'Templates', description: 'Build the pages and article patterns.' },
      { title: 'Production check', description: 'Test with real content and edge cases.' },
      { title: 'Handover', description: 'Deliver templates and usage notes.' }
    ],
    relatedProjects: ['creative-journal', 'vlare-fashion'],
    cover: 'assets/projects/creative-journal.jpg',
    coverAlt: 'The Creative Journal editorial layout system',
    priceLabel: 'Request a quote',
    ctaLabel: 'Start a project',
    ctaHref: '/#contact',
    seoTitle: 'Graphic & Editorial Design — Kuldeep Malviya',
    seoDescription: 'Editorial layout systems, publication design and graphic design by Kuldeep Malviya.',
    status: 'published',
    order: 6,
    archived: false
  }
];

function defaultContent() {
  return {
    hero: {
      eyebrow: 'Graphic Design Portfolio',
      titleLead: 'Distinctive',
      titleBreak: 'by',
      titleAccent: 'design.',
      lede: 'Graphic designer creating identities, digital experiences and visual systems.',
      primaryCtaLabel: 'Explore selected work',
      primaryCtaHref: '/#work',
      secondaryCtaLabel: "Let's talk",
      secondaryCtaHref: '/#contact',
      stats: [
        { value: '45+', label: 'Projects delivered' },
        { value: '5+', label: 'Years of experience' },
        { value: '900+', label: 'Design assets created' }
      ]
    },
    about: {
      label: 'About',
      titleLead: 'The person behind the',
      titleAccent: 'pixels.',
      lede:
        "I'm Kuldeep Malviya, a graphic designer who helps brands look sharp, feel consistent and communicate clearly. I work across brand identity, web design and 3D visualization, turning ideas into thoughtful, high-quality visual experiences.",
      quote:
        'Good design is quiet until it matters. I build systems that stay coherent long after the launch.',
      signature: 'Kuldeep Malviya',
      note: 'Graphic designer · Udaipur',
      based: 'Udaipur, Rajasthan',
      focus: 'Identity & digital',
      status: 'Available'
    },
    contact: {
      heading: 'Have a project in mind?',
      copy: "Tell me what you're building, where it needs to go and what would make it successful.",
      email: 'kuldeep@malviya.design',
      location: 'Udaipur, Rajasthan',
      responseTime: 'Within 48 hours',
      availability: 'Available for new projects',
      note: 'Currently booking Q1 — 2026'
    },
    footer: {
      description: 'Independent graphic designer creating identities, digital experiences and visual systems.',
      location: 'Udaipur, Rajasthan',
      statementLead: 'Distinctive by',
      statementAccent: 'design.',
      statementNote: 'Graphic design · Digital · 3D',
      copyright: '© 2026 Kuldeep Malviya — All rights reserved',
      builtNote: 'Designed & built in Udaipur, Rajasthan'
    },
    availabilityBadge: 'Available for projects'
  };
}

function defaultNav() {
  return {
    primary: [
      { label: 'Work', href: '/#work' },
      { label: 'Services', href: '/services' },
      { label: 'About', href: '/#about' }
    ],
    footer: [
      {
        title: 'Navigate',
        links: [
          { label: 'Work', href: '/#work' },
          { label: 'Capabilities', href: '/#capabilities' },
          { label: 'Services', href: '/services' },
          { label: 'About', href: '/#about' },
          { label: 'Contact', href: '/#contact' }
        ]
      },
      {
        title: 'Elsewhere',
        links: [
          { label: 'Instagram', href: 'https://www.instagram.com/' },
          { label: 'Behance', href: 'https://www.behance.net/' },
          { label: 'LinkedIn', href: 'https://www.linkedin.com/' }
        ]
      },
      {
        title: 'Contact',
        links: [
          { label: 'kuldeep@malviya.design', href: 'mailto:kuldeep@malviya.design' },
          { label: 'Start a project', href: '/#contact' },
          { label: 'Résumé / PDF', href: '/assets/resume.pdf' }
        ]
      }
    ]
  };
}

function defaultSeo() {
  return {
    title: 'Kuldeep Malviya — Graphic Designer · Distinctive by design.',
    description:
      'Kuldeep Malviya is an independent graphic designer creating identities, digital experiences and visual systems. Distinctive by design.',
    shareImage: 'assets/projects/noire.jpg',
    canonicalBase: '',
    noindex: false
  };
}

function createDefaultDb() {
  return {
    version: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    admins: [],
    sessions: [],
    mfaChallenges: [],
    attempts: [],
    projects: PROJECT_SEED.map((p) => ({
      id: uid('prj_'),
      ...p,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    })),
    services: SERVICE_SEED.map((s) => ({
      id: uid('srv_'),
      ...s,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    })),
    reviews: [],
    comments: [],
    enquiries: [],
    tools: [],
    media: MEDIA_SEED.map((m) => ({ ...m })),
    content: defaultContent(),
    nav: defaultNav(),
    seo: defaultSeo(),
    activity: [],
    settings: { siteUrl: '' }
  };
}

/** Migrations run in order; each upgrades to its `to` version. */
const MIGRATIONS = [
  {
    to: 1,
    up(db) {
      db.admins = db.admins || [];
      db.sessions = db.sessions || [];
      db.mfaChallenges = db.mfaChallenges || [];
      db.attempts = db.attempts || [];
      db.projects = db.projects || PROJECT_SEED;
      db.services = db.services || SERVICE_SEED;
      db.reviews = db.reviews || [];
      db.comments = db.comments || [];
      db.media = (db.media && db.media.length) ? db.media : MEDIA_SEED.map((m) => ({ ...m }));
      db.content = db.content || defaultContent();
      db.nav = db.nav || defaultNav();
      db.seo = db.seo || defaultSeo();
      db.activity = db.activity || [];
      db.settings = db.settings || { siteUrl: '' };
      return db;
    }
  }
];

let cache = null;
let writeChain = Promise.resolve();
let requestChain = Promise.resolve();
let remoteStore = null;

function usesFirestore() { return Boolean(remoteStore) && process.env.DATA_STORE === 'firestore'; }
function usesSupabase() { return Boolean(remoteStore) && process.env.DATA_STORE === 'supabase'; }
function usesRemoteStore() { return Boolean(remoteStore); }

// Mirror a contact enquiry into the Supabase `contact_enquiries` table. The
// connected store already holds the project URL and its server-only key, so
// credential names never leave the datastore layer.
async function mirrorContactEnquiry(enquiry) {
  if (!usesSupabase() || !remoteStore || !remoteStore.baseUrl || !remoteStore.key) return false;
  const legacyJwt = remoteStore.key.split('.').length === 3;
  try {
    const url = new URL('/rest/v1/contact_enquiries', remoteStore.baseUrl);
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        apikey: remoteStore.key,
        ...(legacyJwt ? { Authorization: `Bearer ${remoteStore.key}` } : {}),
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        id: enquiry.id,
        name: enquiry.name,
        email: enquiry.email,
        service: enquiry.service,
        budget: enquiry.budget,
        message: enquiry.message,
        status: 'unread',
        ip: enquiry.ipHash,
        user_agent: enquiry.userAgent,
        created_at: enquiry.createdAt
      }),
      signal: AbortSignal.timeout(5000)
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function initialize() {
  const mode = process.env.DATA_STORE || 'json';
  if (!['json', 'firestore', 'supabase'].includes(mode)) throw new Error('DATA_STORE must be json, firestore, or supabase.');
  if (mode === 'json') return load();
  try {
    remoteStore = mode === 'supabase'
      ? require('./supabase-store').connect()
      : require('./firestore-store').connect();
    cache = await remoteStore.load();
    return cache;
  } catch (err) {
    console.warn(`[DATA_STORE] Notice: Remote store (${mode}) could not be reached: ${err.message}. Running with local data/db.json store.`);
    remoteStore = null;
    return load();
  }
}

// Serialize stateful requests because the existing CMS works with an in-memory
// snapshot. A revision check refreshes it when another server has committed.
function withRequest(task) {
  const run = requestChain.then(async () => {
    if (!remoteStore) throw new Error('Remote datastore is not initialized.');
    await writeChain.catch(() => {});
    if (!cache || await remoteStore.refreshNeeded()) cache = await remoteStore.load();
    try { return await task(); }
    finally { await writeChain.catch(() => {}); }
  });
  requestChain = run.catch(() => {});
  return run;
}

async function reload() {
  if (remoteStore) {
    await writeChain.catch(() => {});
    cache = await remoteStore.load();
    return cache;
  }
  cache = null;
  return load();
}

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function load() {
  if (cache) return cache;
  if (usesRemoteStore()) throw new Error('Initialize the remote datastore before reading it.');
  ensureDir();
  if (!fs.existsSync(DB_FILE)) {
    cache = createDefaultDb();
    persistSync();
    return cache;
  }
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (err) {
    throw new Error(`data/db.json is not valid JSON: ${err.message}`);
  }
  let db = raw;
  const startVersion = db.version || 0;
  for (const migration of MIGRATIONS) {
    if ((db.version || 0) < migration.to) {
      db = migration.up(db);
      db.version = migration.to;
    }
  }
  if ((db.version || 0) < SCHEMA_VERSION) db.version = SCHEMA_VERSION;
  if (startVersion !== db.version) {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  }
  cache = db;
  return cache;
}

function persistSync() {
  ensureDir();
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(cache, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

function syncStaticData(db) {
  try {
    const publicData = {
      projects: db.projects || [],
      services: db.services || [],
      reviews: db.reviews || [],
      tools: db.tools || [],
      content: db.content || {},
      nav: db.nav || {},
      seo: db.seo || {},
      settings: db.settings || {}
    };
    const jsPath = path.join(ROOT, 'assets', 'data.js');
    fs.writeFileSync(jsPath, 'window.PORTFOLIO_DATA = ' + JSON.stringify(publicData, null, 2) + ';\n', 'utf-8');
  } catch (e) {}
}

/** Atomic async save; calls are serialised so writes never interleave. */
function save() {
  if (usesRemoteStore()) {
    if (!remoteStore || !cache) return Promise.reject(new Error('Remote datastore is not initialized.'));
    const snapshot = JSON.parse(JSON.stringify(cache));
    const commit = () => remoteStore.save(snapshot).then((res) => { syncStaticData(snapshot); return res; });
    writeChain = writeChain.then(commit, commit);
    return writeChain;
  }
  writeChain = writeChain.then(
    () =>
      new Promise((resolve, reject) => {
        ensureDir();
        const tmp = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
        fs.writeFile(tmp, JSON.stringify(cache, null, 2), (err) => {
          if (err) return reject(err);
          fs.rename(tmp, DB_FILE, (renameErr) => {
            if (renameErr) return reject(renameErr);
            syncStaticData(cache);
            resolve();
          });
        });
      })
  );
  return writeChain;
}

function logActivity(actor, action, entity, entityId, meta = '') {
  const db = load();
  db.activity.unshift({
    id: uid('log_'),
    at: new Date().toISOString(),
    actor: actor || 'system',
    action,
    entity,
    entityId: entityId || '',
    meta: typeof meta === 'string' ? meta : JSON.stringify(meta)
  });
  db.activity = db.activity.slice(0, 300);
}

module.exports = {
  ROOT,
  DATA_DIR,
  DB_FILE,
  SCHEMA_VERSION,
  load,
  reload,
  save,
  initialize,
  usesFirestore,
  usesSupabase,
  usesRemoteStore,
  withRequest,
  mirrorContactEnquiry,
  uid,
  logActivity,
  createDefaultDb,
  defaultContent,
  defaultNav,
  defaultSeo,
  PROJECT_SEED,
  SERVICE_SEED
};
