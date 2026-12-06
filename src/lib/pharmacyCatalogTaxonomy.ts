import { ProductClassification } from '../types/pharmacy';

export type PharmacyDepartmentId =
  | 'all'
  | 'rx'
  | 'otc'
  | 'vitamins'
  | 'medical_supplies'
  | 'medical_devices'
  | 'first_aid'
  | 'personal_care'
  | 'skin_care'
  | 'baby_mother'
  | 'oral_dental'
  | 'family_planning'
  | 'nutrition_drinks'
  | 'herbal_traditional'
  | 'eye_ear'
  | 'health_diagnostics';

export interface PharmacyDepartmentDef {
  id: Exclude<PharmacyDepartmentId, 'all'>;
  number: number;
  label: string;
  shortLabel: string;
  description: string;
  badgeLabel: string;
  badgeClass: string;
  subcategories: string[];
}

export const PHARMACY_DEPARTMENTS: PharmacyDepartmentDef[] = [
  {
    id: 'rx',
    number: 1,
    label: 'Prescription Medicines (Rx)',
    shortLabel: 'Rx Medicines',
    description: 'Antibiotics, maintenance & Rx therapy',
    badgeLabel: 'Rx',
    badgeClass: 'bg-red-50 text-red-700 border border-red-200',
    subcategories: [
      'Antibiotics',
      'Antihypertensive Medicines',
      'Antidiabetic Medicines',
      'Cardiovascular Medicines',
      'Cholesterol Medicines',
      'Antidepressants',
      'Anticonvulsants',
      'Antifungal Medicines',
      'Antiviral Medicines',
      'Asthma Medicines',
      'Corticosteroids',
      'Hormonal Medicines',
      'Gastrointestinal Medicines',
      'Dermatological Medicines',
      'Prescription Pain Medicines',
    ],
  },
  {
    id: 'otc',
    number: 2,
    label: 'Over-the-Counter Medicines (OTC)',
    shortLabel: 'OTC Medicines',
    description: 'Pain, fever, cough, cold & stomach care',
    badgeLabel: 'OTC',
    badgeClass: 'bg-sky-50 text-sky-700 border border-sky-200',
    subcategories: [
      'Paracetamol',
      'Ibuprofen',
      'Mefenamic Acid',
      'Antihistamines',
      'Cough Syrups',
      'Cold & Flu Medicines',
      'Decongestants',
      'Antacids',
      'Anti-Diarrheal Medicines',
      'Laxatives',
      'Motion Sickness Medicines',
      'Oral Rehydration Salts',
      'Lozenges',
      'Topical Pain Relievers',
    ],
  },
  {
    id: 'vitamins',
    number: 3,
    label: 'Vitamins & Supplements',
    shortLabel: 'Vitamins',
    description: 'Multivitamins, minerals & immunity',
    badgeLabel: 'Vitamin',
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    subcategories: [
      'Multivitamins',
      'Vitamin C',
      'Vitamin B Complex',
      'Vitamin D',
      'Vitamin E',
      'Vitamin A',
      'Calcium',
      'Iron',
      'Zinc',
      'Magnesium',
      'Fish Oil',
      'Omega-3',
      'Glutathione',
      'Collagen',
      'Probiotics',
      "Children's Vitamins",
      'Prenatal Vitamins',
      'Immunity Supplements',
    ],
  },
  {
    id: 'medical_supplies',
    number: 4,
    label: 'Medical Supplies',
    shortLabel: 'Med Supplies',
    description: 'Masks, gloves, alcohol, gauze & syringes',
    badgeLabel: 'Supply',
    badgeClass: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
    subcategories: [
      'Surgical Masks',
      'Disposable Gloves',
      'Face Shields',
      'Alcohol',
      'Cotton Balls',
      'Cotton Buds',
      'Gauze',
      'Bandages',
      'Medical Tape',
      'Wound Dressings',
      'Syringes',
      'Needles',
      'Thermometers',
      'Hot & Cold Packs',
    ],
  },
  {
    id: 'medical_devices',
    number: 5,
    label: 'Medical Devices',
    shortLabel: 'Med Devices',
    description: 'BP monitors, glucometers & nebulizers',
    badgeLabel: 'Device',
    badgeClass: 'bg-violet-50 text-violet-700 border border-violet-200',
    subcategories: [
      'Digital Thermometers',
      'Blood Pressure Monitors',
      'Blood Glucose Monitors',
      'Glucose Test Strips',
      'Pulse Oximeters',
      'Nebulizers',
      'Weighing Scales',
      'Hearing Aids',
      'Mobility Aids',
      'Pregnancy Test Kits',
    ],
  },
  {
    id: 'first_aid',
    number: 6,
    label: 'First Aid & Wound Care',
    shortLabel: 'First Aid',
    description: 'Antiseptics, plasters & burn creams',
    badgeLabel: 'First Aid',
    badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200',
    subcategories: [
      'Povidone-Iodine',
      'Hydrogen Peroxide',
      'Antiseptic Solutions',
      'Wound Cleansers',
      'Burn Creams',
      'Antibiotic Ointments',
      'Plasters',
      'Elastic Bandages',
      'Wound Pads',
      'Medical Dressings',
    ],
  },
  {
    id: 'personal_care',
    number: 7,
    label: 'Personal Care & Hygiene',
    shortLabel: 'Personal Care',
    description: 'Sanitizers, soaps, wipes & adult care',
    badgeLabel: 'Hygiene',
    badgeClass: 'bg-cyan-50 text-cyan-800 border border-cyan-200',
    subcategories: [
      'Hand Sanitizers',
      'Hand Soaps',
      'Body Wash',
      'Shampoo',
      'Conditioner',
      'Deodorants',
      'Wet Wipes',
      'Tissue Paper',
      'Feminine Wash',
      'Sanitary Pads',
      'Pantyliners',
      'Adult Diapers',
    ],
  },
  {
    id: 'skin_care',
    number: 8,
    label: 'Skin Care & Dermatology',
    shortLabel: 'Skin Care',
    description: 'Cleansers, sunscreens, acne & creams',
    badgeLabel: 'Skin',
    badgeClass: 'bg-pink-50 text-pink-700 border border-pink-200',
    subcategories: [
      'Facial Cleansers',
      'Moisturizers',
      'Sunscreen',
      'Acne Products',
      'Anti-Acne Cleansers',
      'Petroleum Jelly',
      'Body Lotions',
      'Baby Creams',
      'Anti-Fungal Creams',
      'Skin Protectants',
    ],
  },
  {
    id: 'baby_mother',
    number: 9,
    label: 'Baby & Mother Care',
    shortLabel: 'Baby & Mom',
    description: 'Infant milk formula, diapers & maternity',
    badgeLabel: 'Baby/Mom',
    badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200',
    subcategories: [
      'Baby Milk Formula',
      'Baby Bottles',
      'Baby Wipes',
      'Baby Diapers',
      'Baby Shampoo',
      'Baby Lotion',
      'Baby Powder',
      'Breast Pumps',
      'Nursing Pads',
      'Prenatal Supplements',
      'Postnatal Supplies',
    ],
  },
  {
    id: 'oral_dental',
    number: 10,
    label: 'Oral & Dental Care',
    shortLabel: 'Oral Care',
    description: 'Toothpaste, mouthwash & mouth ulcer care',
    badgeLabel: 'Oral',
    badgeClass: 'bg-teal-50 text-teal-800 border border-teal-200',
    subcategories: [
      'Toothpaste',
      'Toothbrushes',
      'Mouthwash',
      'Dental Floss',
      'Denture Adhesives',
      'Oral Pain Relief',
      'Mouth Ulcer Products',
      'Dental Care Kits',
    ],
  },
  {
    id: 'family_planning',
    number: 11,
    label: 'Family Planning & Reproductive Health',
    shortLabel: 'Family Plan',
    description: 'Condoms, test kits, lubricants & menstrual',
    badgeLabel: 'Repro',
    badgeClass: 'bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200',
    subcategories: [
      'Condoms',
      'Pregnancy Test Kits',
      'Ovulation Test Kits',
      'Lubricants',
      'Sanitary Products',
      'Menstrual Care Products',
    ],
  },
  {
    id: 'nutrition_drinks',
    number: 12,
    label: 'Nutrition & Health Drinks',
    shortLabel: 'Nutrition/Milk',
    description: 'Adult nutritional milk, protein & electrolytes',
    badgeLabel: 'Milk/Nutr',
    badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200',
    subcategories: [
      'Nutritional Milk',
      'Adult Nutrition Drinks',
      'Protein Supplements',
      'Electrolyte Drinks',
      'Oral Nutrition Supplements',
      'Fiber Supplements',
      'Specialized Nutrition Products',
    ],
  },
  {
    id: 'herbal_traditional',
    number: 13,
    label: 'Herbal & Traditional Products',
    shortLabel: 'Herbal',
    description: 'Lagundi, sambong, ampalaya & malunggay',
    badgeLabel: 'Herbal',
    badgeClass: 'bg-lime-50 text-lime-800 border border-lime-200',
    subcategories: [
      'Lagundi Products',
      'Sambong Products',
      'Ampalaya Supplements',
      'Malunggay Supplements',
      'Ginger Products',
      'Herbal Teas',
      'Herbal Capsules',
    ],
  },
  {
    id: 'eye_ear',
    number: 14,
    label: 'Eye & Ear Care',
    shortLabel: 'Eye & Ear',
    description: 'Artificial tears, lens solution & ear drops',
    badgeLabel: 'Eye/Ear',
    badgeClass: 'bg-blue-50 text-blue-700 border border-blue-200',
    subcategories: [
      'Artificial Tears',
      'Lubricating Eye Drops',
      'Contact Lens Solutions',
      'Eye Wash',
      'Ear Drops',
      'Ear Cleaning Products',
      'Contact Lenses',
    ],
  },
  {
    id: 'health_diagnostics',
    number: 15,
    label: 'Health & Diagnostic Products',
    shortLabel: 'Diagnostics',
    description: 'Test kits, lancets, glucose & urine strips',
    badgeLabel: 'Diagnostic',
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-300',
    subcategories: [
      'Pregnancy Test Kits',
      'COVID-19 Test Kits',
      'Blood Glucose Test Strips',
      'Cholesterol Test Kits',
      'Lancets',
      'Urine Test Strips',
      'Diagnostic Accessories',
    ],
  },
];

export const DEPARTMENT_BY_ID = new Map<
  Exclude<PharmacyDepartmentId, 'all'>,
  PharmacyDepartmentDef
>(PHARMACY_DEPARTMENTS.map((dept) => [dept.id, dept]));

export const ALL_PHARMACY_CATEGORIES: string[] = [
  ...PHARMACY_DEPARTMENTS.map((d) => d.label),
  'Antibiotics',
  'Analgesics',
  'Cardiovascular',
  'Endocrine',
  'Respiratory',
  'Gastrointestinal',
  'Allergy',
  'Dermatology',
  'Supplements',
  'Milk & Nutrition',
  'Other',
];

export interface ResolvedTaxonomy {
  departmentId: Exclude<PharmacyDepartmentId, 'all'>;
  departmentLabel: string;
  subcategory: string;
  badgeLabel: string;
  badgeClass: string;
}

export function resolveProductTaxonomy(item: {
  name: string;
  genericName?: string;
  category?: string;
  subcategory?: string;
  productClassification?: ProductClassification;
  requiresPrescription?: boolean;
  summary?: string;
  indication?: string;
}): ResolvedTaxonomy {
  const cat = (item.category || '').trim();
  const catLower = cat.toLowerCase();
  const text = [
    item.name,
    item.genericName || '',
    cat,
    item.summary || '',
    item.indication || '',
  ]
    .join(' ')
    .toLowerCase();

  const pick = (
    departmentId: Exclude<PharmacyDepartmentId, 'all'>,
    subcategory: string
  ): ResolvedTaxonomy => {
    const dept = DEPARTMENT_BY_ID.get(departmentId)!;
    return {
      departmentId,
      departmentLabel: dept.label,
      subcategory: item.subcategory || subcategory,
      badgeLabel: dept.badgeLabel,
      badgeClass: dept.badgeClass,
    };
  };

  // Explicit department matches
  for (const dept of PHARMACY_DEPARTMENTS) {
    if (catLower === dept.label.toLowerCase()) {
      const matchedSub =
        item.subcategory ||
        dept.subcategories.find((sub) => text.includes(sub.toLowerCase())) ||
        dept.subcategories[0];
      return pick(dept.id, matchedSub);
    }
  }

  // 13. Herbal & Traditional Products
  if (
    item.productClassification === 'Herbal / Traditional' ||
    catLower.includes('herbal') ||
    /lagundi|ascof|sambong|ampalaya|charantia|malunggay|natalac|salabat|ginger|herbal tea|serpentina|mx3/.test(
      text
    )
  ) {
    if (/lagundi|ascof/.test(text)) return pick('herbal_traditional', 'Lagundi Products');
    if (/sambong|re-leaf/.test(text)) return pick('herbal_traditional', 'Sambong Products');
    if (/ampalaya|charantia/.test(text)) return pick('herbal_traditional', 'Ampalaya Supplements');
    if (/malunggay|natalac/.test(text)) return pick('herbal_traditional', 'Malunggay Supplements');
    if (/ginger|salabat/.test(text)) return pick('herbal_traditional', 'Ginger Products');
    if (/tea/.test(text)) return pick('herbal_traditional', 'Herbal Teas');
    return pick('herbal_traditional', 'Herbal Capsules');
  }

  // 14. Eye & Ear Care
  if (
    catLower.includes('eye') ||
    catLower.includes('ear') ||
    /artificial tears|systane|eye mo|eye drop|eye wash|optrex|contact lens|renu|ear drop|earwax|ear clean|otitis/.test(
      text
    )
  ) {
    if (/artificial tears|systane/.test(text)) return pick('eye_ear', 'Artificial Tears');
    if (/eye mo|lubricat/.test(text)) return pick('eye_ear', 'Lubricating Eye Drops');
    if (/lens solution|renu/.test(text)) return pick('eye_ear', 'Contact Lens Solutions');
    if (/eye wash|optrex/.test(text)) return pick('eye_ear', 'Eye Wash');
    if (/ear drop|otic|auralgan/.test(text)) return pick('eye_ear', 'Ear Drops');
    if (/ear clean|earwax/.test(text)) return pick('eye_ear', 'Ear Cleaning Products');
    if (/contact lens/.test(text)) return pick('eye_ear', 'Contact Lenses');
    return pick('eye_ear', 'Lubricating Eye Drops');
  }

  // 15. Health & Diagnostic Products
  if (
    catLower.includes('diagnostic') ||
    /covid-19|antigen|cholesterol test|urine test|lancet|softclix|diagnostic/.test(text)
  ) {
    if (/pregnancy test/.test(text)) return pick('health_diagnostics', 'Pregnancy Test Kits');
    if (/covid|antigen/.test(text)) return pick('health_diagnostics', 'COVID-19 Test Kits');
    if (/glucose.*strip|test strip/.test(text) && /glucose|accu-chek|onetouch/.test(text)) {
      return pick('health_diagnostics', 'Blood Glucose Test Strips');
    }
    if (/cholesterol/.test(text)) return pick('health_diagnostics', 'Cholesterol Test Kits');
    if (/lancet/.test(text)) return pick('health_diagnostics', 'Lancets');
    if (/urine/.test(text)) return pick('health_diagnostics', 'Urine Test Strips');
    return pick('health_diagnostics', 'Diagnostic Accessories');
  }

  // 11. Family Planning & Reproductive Health
  if (
    catLower.includes('family planning') ||
    catLower.includes('reproductive') ||
    /condom|durex|trust|ovulation|lubricant|k-y jelly|menstrual/.test(text)
  ) {
    if (/condom/.test(text)) return pick('family_planning', 'Condoms');
    if (/pregnancy/.test(text)) return pick('family_planning', 'Pregnancy Test Kits');
    if (/ovulation/.test(text)) return pick('family_planning', 'Ovulation Test Kits');
    if (/lubricant|k-y/.test(text)) return pick('family_planning', 'Lubricants');
    if (/menstrual/.test(text)) return pick('family_planning', 'Menstrual Care Products');
    return pick('family_planning', 'Sanitary Products');
  }

  // 10. Oral & Dental Care
  if (
    catLower.includes('oral') ||
    catLower.includes('dental') ||
    /toothpaste|colgate|sensodyne|toothbrush|oral-b|mouthwash|listerine|bactidol|dental floss|denture|polident|mouth ulcer|kamillosan|daktarin oral/.test(
      text
    )
  ) {
    if (/toothpaste|colgate|sensodyne/.test(text)) return pick('oral_dental', 'Toothpaste');
    if (/toothbrush/.test(text)) return pick('oral_dental', 'Toothbrushes');
    if (/mouthwash|listerine|bactidol/.test(text)) return pick('oral_dental', 'Mouthwash');
    if (/floss/.test(text)) return pick('oral_dental', 'Dental Floss');
    if (/denture|polident/.test(text)) return pick('oral_dental', 'Denture Adhesives');
    if (/ulcer|kenalog|kamillosan/.test(text)) return pick('oral_dental', 'Mouth Ulcer Products');
    if (/dental.*kit/.test(text)) return pick('oral_dental', 'Dental Care Kits');
    return pick('oral_dental', 'Oral Pain Relief');
  }

  // 5. Medical Devices
  if (
    catLower.includes('device') ||
    /digital thermometer|blood pressure monitor|bp monitor|omron|glucometer|glucose monitor|pulse oximeter|nebulizer|weighing scale|hearing aid|mobility aid|quad cane|crutch/.test(
      text
    )
  ) {
    if (/digital thermometer/.test(text)) return pick('medical_devices', 'Digital Thermometers');
    if (/blood pressure|bp monitor/.test(text)) {
      return pick('medical_devices', 'Blood Pressure Monitors');
    }
    if (/glucose monitor|glucometer/.test(text)) {
      return pick('medical_devices', 'Blood Glucose Monitors');
    }
    if (/test strip/.test(text)) return pick('medical_devices', 'Glucose Test Strips');
    if (/oximeter/.test(text)) return pick('medical_devices', 'Pulse Oximeters');
    if (/nebulizer/.test(text)) return pick('medical_devices', 'Nebulizers');
    if (/scale/.test(text)) return pick('medical_devices', 'Weighing Scales');
    if (/hearing aid/.test(text)) return pick('medical_devices', 'Hearing Aids');
    if (/mobility|cane|walker/.test(text)) return pick('medical_devices', 'Mobility Aids');
    if (/pregnancy test/.test(text)) return pick('medical_devices', 'Pregnancy Test Kits');
    return pick('medical_devices', 'Digital Thermometers');
  }

  // 6. First Aid & Wound Care
  if (
    catLower.includes('first aid') ||
    catLower.includes('wound') ||
    /povidone|betadine|hydrogen peroxide|agua oxigenada|antiseptic|wound cleanser|burn cream|silver sulfadiazine|flamazine|mupirocin|antibiotic ointment|plaster|hansaplast|elastic bandage|wound pad|tegaderm/.test(
      text
    )
  ) {
    if (/povidone|betadine/.test(text)) return pick('first_aid', 'Povidone-Iodine');
    if (/hydrogen peroxide|oxigenada/.test(text)) return pick('first_aid', 'Hydrogen Peroxide');
    if (/burn/.test(text)) return pick('first_aid', 'Burn Creams');
    if (/mupirocin|ointment|terramycin/.test(text)) {
      return pick('first_aid', 'Antibiotic Ointments');
    }
    if (/plaster|hansaplast|band-aid/.test(text)) return pick('first_aid', 'Plasters');
    if (/elastic bandage/.test(text)) return pick('first_aid', 'Elastic Bandages');
    if (/wound pad/.test(text)) return pick('first_aid', 'Wound Pads');
    if (/wound cleanser|saline/.test(text)) return pick('first_aid', 'Wound Cleansers');
    if (/dressing|tegaderm/.test(text)) return pick('first_aid', 'Medical Dressings');
    return pick('first_aid', 'Antiseptic Solutions');
  }

  // 4. Medical Supplies
  if (
    item.productClassification === 'Medical Supply & Devices' ||
    catLower.includes('medical suppl') ||
    /surgical mask|nitrile|disposable glove|face shield|isopropyl alcohol|ethyl alcohol|cotton ball|cotton bud|gauze|medical tape|micropore|syringe|hypodermic needle|hot & cold|thermometer/.test(
      text
    )
  ) {
    if (/mask/.test(text)) return pick('medical_supplies', 'Surgical Masks');
    if (/glove/.test(text)) return pick('medical_supplies', 'Disposable Gloves');
    if (/face shield/.test(text)) return pick('medical_supplies', 'Face Shields');
    if (/alcohol/.test(text)) return pick('medical_supplies', 'Alcohol');
    if (/cotton ball/.test(text)) return pick('medical_supplies', 'Cotton Balls');
    if (/cotton bud/.test(text)) return pick('medical_supplies', 'Cotton Buds');
    if (/gauze/.test(text)) return pick('medical_supplies', 'Gauze');
    if (/tape|micropore/.test(text)) return pick('medical_supplies', 'Medical Tape');
    if (/bandage/.test(text)) return pick('medical_supplies', 'Bandages');
    if (/dressing/.test(text)) return pick('medical_supplies', 'Wound Dressings');
    if (/syringe/.test(text)) return pick('medical_supplies', 'Syringes');
    if (/needle/.test(text)) return pick('medical_supplies', 'Needles');
    if (/thermometer/.test(text)) return pick('medical_supplies', 'Thermometers');
    return pick('medical_supplies', 'Hot & Cold Packs');
  }

  // 9. Baby & Mother Care (including infant/toddler milk formulas)
  if (
    catLower.includes('baby') ||
    catLower.includes('mother') ||
    /enfamil|enfagrow|bonna|similac|nan optipro|lactum|nido|bonakid|promil|pediasure|anmum|baby bottle|baby wipe|baby diaper|pampers|baby shampoo|baby lotion|baby powder|breast pump|nursing pad|postnatal/.test(
      text
    )
  ) {
    if (/bottle/.test(text)) return pick('baby_mother', 'Baby Bottles');
    if (/wipe/.test(text)) return pick('baby_mother', 'Baby Wipes');
    if (/diaper|pampers/.test(text)) return pick('baby_mother', 'Baby Diapers');
    if (/shampoo/.test(text)) return pick('baby_mother', 'Baby Shampoo');
    if (/lotion/.test(text)) return pick('baby_mother', 'Baby Lotion');
    if (/powder/.test(text)) return pick('baby_mother', 'Baby Powder');
    if (/breast pump/.test(text)) return pick('baby_mother', 'Breast Pumps');
    if (/nursing pad/.test(text)) return pick('baby_mother', 'Nursing Pads');
    if (/postnatal/.test(text)) return pick('baby_mother', 'Postnatal Supplies');
    if (/prenatal|anmum|natalwiz/.test(text)) return pick('baby_mother', 'Prenatal Supplements');
    return pick('baby_mother', 'Baby Milk Formula');
  }

  // 12. Nutrition & Health Drinks (Adult nutritional milk, protein, electrolytes, fiber)
  if (
    !/oral rehydration|hydrite|oresol/.test(text) &&
    (catLower.includes('milk') ||
      catLower.includes('nutrition') ||
      /ensure|glucerna|sustagen|anlene|bear brand|protein|electrolyte|pocari|oral nutrition|fresubin|fiber|c-lium|nepro|peptamen/.test(
        text
      ))
  ) {
    if (/protein/.test(text)) return pick('nutrition_drinks', 'Protein Supplements');
    if (/electrolyte|pocari|gatorade/.test(text)) {
      return pick('nutrition_drinks', 'Electrolyte Drinks');
    }
    if (/fiber|c-lium/.test(text)) return pick('nutrition_drinks', 'Fiber Supplements');
    if (/nepro|peptamen|glucerna|specialized/.test(text)) {
      return pick('nutrition_drinks', 'Specialized Nutrition Products');
    }
    if (/fresubin|fortisip|ready-to-drink/.test(text)) {
      return pick('nutrition_drinks', 'Oral Nutrition Supplements');
    }
    if (/ensure|sustagen/.test(text)) {
      return pick('nutrition_drinks', 'Adult Nutrition Drinks');
    }
    return pick('nutrition_drinks', 'Nutritional Milk');
  }

  // 7. Personal Care & Hygiene
  if (
    catLower.includes('personal care') ||
    catLower.includes('hygiene') ||
    /hand sanitizer|purell|hand soap|safeguard|body wash|shampoo|conditioner|deodorant|rexona|wet wipe|tissue paper|feminine wash|ph care|sanitary pad|modess|pantyliner|carefree|adult diaper|caress/.test(
      text
    )
  ) {
    if (/sanitizer/.test(text)) return pick('personal_care', 'Hand Sanitizers');
    if (/hand soap/.test(text)) return pick('personal_care', 'Hand Soaps');
    if (/body wash/.test(text)) return pick('personal_care', 'Body Wash');
    if (/shampoo/.test(text)) return pick('personal_care', 'Shampoo');
    if (/conditioner/.test(text)) return pick('personal_care', 'Conditioner');
    if (/deodorant/.test(text)) return pick('personal_care', 'Deodorants');
    if (/wet wipe/.test(text)) return pick('personal_care', 'Wet Wipes');
    if (/tissue/.test(text)) return pick('personal_care', 'Tissue Paper');
    if (/feminine wash|ph care/.test(text)) return pick('personal_care', 'Feminine Wash');
    if (/pantyliner/.test(text)) return pick('personal_care', 'Pantyliners');
    if (/adult diaper/.test(text)) return pick('personal_care', 'Adult Diapers');
    return pick('personal_care', 'Sanitary Pads');
  }

  // 8. Skin Care & Dermatology (non-Rx or skincare)
  if (
    catLower.includes('skin care') ||
    (catLower.includes('dermatolog') && !item.requiresPrescription) ||
    /facial cleanser|cetaphil|moisturizer|aveeno|sunscreen|sunexpert|acne|benzac|petroleum jelly|vaseline|body lotion|nivea|baby cream|canesten|clotrimazole|ketoconazole|calmoseptine|hydrocortisone|cortaid/.test(
      text
    )
  ) {
    if (/anti-acne cleanser|celeteque/.test(text)) {
      return pick('skin_care', 'Anti-Acne Cleansers');
    }
    if (/acne|benzac/.test(text)) return pick('skin_care', 'Acne Products');
    if (/facial cleanser|cetaphil/.test(text)) return pick('skin_care', 'Facial Cleansers');
    if (/moisturizer|aveeno/.test(text)) return pick('skin_care', 'Moisturizers');
    if (/sunscreen|spf/.test(text)) return pick('skin_care', 'Sunscreen');
    if (/petroleum|vaseline/.test(text)) return pick('skin_care', 'Petroleum Jelly');
    if (/body lotion|nivea/.test(text)) return pick('skin_care', 'Body Lotions');
    if (/baby cream|mustela/.test(text)) return pick('skin_care', 'Baby Creams');
    if (/fungal|canesten|clotrimazole/.test(text)) {
      return pick('skin_care', 'Anti-Fungal Creams');
    }
    return pick('skin_care', 'Skin Protectants');
  }

  // 3. Vitamins & Supplements
  if (
    item.productClassification === 'Vitamins & Supplements' ||
    catLower.includes('supplement') ||
    catLower.includes('vitamin')
  ) {
    if (/prenatal|obimin|hemarate|iberet/.test(text)) {
      return pick('vitamins', 'Prenatal Vitamins');
    }
    if (/ceelin|growee|cherifer|tiki-tiki|nutrilin|scott|centrum kids|appebon kid|kid/.test(text)) {
      return pick('vitamins', "Children's Vitamins");
    }
    if (/probiotic|erceflora|floratil|lacto/.test(text)) {
      return pick('vitamins', 'Probiotics');
    }
    if (/glutathione|gluta/.test(text)) return pick('vitamins', 'Glutathione');
    if (/collagen/.test(text)) return pick('vitamins', 'Collagen');
    if (/omega-3|omega 3/.test(text)) return pick('vitamins', 'Omega-3');
    if (/fish oil/.test(text)) return pick('vitamins', 'Fish Oil');
    if (/magnesium/.test(text)) return pick('vitamins', 'Magnesium');
    if (/calcium/.test(text)) return pick('vitamins', 'Calcium');
    if (/iron|ferrous/.test(text)) return pick('vitamins', 'Iron');
    if (/zinc|immunpro|conzace/.test(text)) return pick('vitamins', 'Zinc');
    if (/vitamin d|cholecalciferol|d3|fern-d/.test(text)) return pick('vitamins', 'Vitamin D');
    if (/vitamin e|myra/.test(text)) return pick('vitamins', 'Vitamin E');
    if (/vitamin a|retinol/.test(text)) return pick('vitamins', 'Vitamin A');
    if (/b-complex|b complex|neurobion|enervon|surbex|revicon/.test(text)) {
      return pick('vitamins', 'Vitamin B Complex');
    }
    if (/ascorbic|vitamin c|poten-cee|fern-c|pure-c|sodium ascorbate/.test(text)) {
      return pick('vitamins', 'Vitamin C');
    }
    if (/immun/.test(text)) return pick('vitamins', 'Immunity Supplements');
    return pick('vitamins', 'Multivitamins');
  }

  // 1. Prescription Medicines (Rx)
  if (item.requiresPrescription) {
    if (
      catLower.includes('antibiotic') ||
      /amoxicillin|azithromycin|cefalexin|cefuroxime|ciprofloxacin|co-amoxiclav|augmentin|clindamycin|doxycycline|metronidazole|cotrimoxazole|levofloxacin|clarithromycin|amoxil|zithromax/.test(
        text
      )
    ) {
      return pick('rx', 'Antibiotics');
    }
    if (/antidepressant|escitalopram|sertraline|fluoxetine/.test(text)) {
      return pick('rx', 'Antidepressants');
    }
    if (/anticonvulsant|levetiracetam|valpro|gabapentin|carbamazepine|phenytoin|rivotril|clonazepam/.test(text)) {
      return pick('rx', 'Anticonvulsants');
    }
    if (/antifungal|fluconazole|itraconazole|terbinafine/.test(text)) {
      return pick('rx', 'Antifungal Medicines');
    }
    if (/antiviral|acyclovir|oseltamivir|valacyclovir/.test(text)) {
      return pick('rx', 'Antiviral Medicines');
    }
    if (/corticosteroid|prednisone|methylprednisolone|dexamethasone|betamethasone/.test(text)) {
      return pick('rx', 'Corticosteroids');
    }
    if (/hormonal|levothyroxine|thyroid|norethisterone|ethinylestradiol|progesterone/.test(text)) {
      return pick('rx', 'Hormonal Medicines');
    }
    if (
      catLower.includes('endocrine') ||
      /metformin|gliclazide|glimepiride|sitagliptin|empagliflozin|insulin|glucophage/.test(text)
    ) {
      return pick('rx', 'Antidiabetic Medicines');
    }
    if (/atorvastatin|rosuvastatin|simvastatin|fenofibrate|cholesterol|lipitor/.test(text)) {
      return pick('rx', 'Cholesterol Medicines');
    }
    if (
      /losartan|amlodipine|valsartan|telmisartan|irbesartan|captopril|lisinopril|enalapril|nifedipine|cozaar|norvasc|zestril|hypertension/.test(
        text
      )
    ) {
      return pick('rx', 'Antihypertensive Medicines');
    }
    if (
      catLower.includes('cardiovascular') ||
      /clopidogrel|aspirin|carvedilol|metoprolol|bisoprolol|furosemide|spironolactone|digoxin|aldactone/.test(
        text
      )
    ) {
      return pick('rx', 'Cardiovascular Medicines');
    }
    if (
      catLower.includes('respiratory') ||
      /salbutamol|ventolin|montelukast|singulair|budesonide|fluticasone|seretide|symbicort|asthma/.test(
        text
      )
    ) {
      return pick('rx', 'Asthma Medicines');
    }
    if (catLower.includes('gastrointestinal')) {
      return pick('rx', 'Gastrointestinal Medicines');
    }
    if (catLower.includes('dermatolog')) {
      return pick('rx', 'Dermatological Medicines');
    }
    if (catLower.includes('analgesic') || /mefenamic|celecoxib|tramadol|ketorolac|etoricoxib/.test(text)) {
      return pick('rx', 'Prescription Pain Medicines');
    }
    return pick('rx', 'Antibiotics');
  }

  // 2. Over-the-Counter Medicines (OTC)
  if (/bioflu|decolgen|symdex|cold.*flu|cold & flu|multi-symptom.*flu/.test(text)) {
    return pick('otc', 'Cold & Flu Medicines');
  }
  if (/paracetamol|biogesic|calpol|tempra|tylenol/.test(text)) {
    return pick('otc', 'Paracetamol');
  }
  if (/ibuprofen|advil|alaxan|medicol/.test(text)) {
    return pick('otc', 'Ibuprofen');
  }
  if (/mefenamic/.test(text)) {
    return pick('otc', 'Mefenamic Acid');
  }
  if (catLower.includes('allergy') || /cetirizine|loratadine|diphenhydramine|zyrtec|allerkid|alnix|claritin/.test(text)) {
    return pick('otc', 'Antihistamines');
  }
  if (/lozenge|strepsils|difflam/.test(text)) {
    return pick('otc', 'Lozenges');
  }
  if (/salonpas|tiger balm|counterpain|omega pain|katinko|topical/.test(text)) {
    return pick('otc', 'Topical Pain Relievers');
  }
  if (/oral rehydration|hydrite|oresol|pedialyte/.test(text)) {
    return pick('otc', 'Oral Rehydration Salts');
  }
  if (/laxative|dulcolax|bisacodyl|lactulose|senokot/.test(text)) {
    return pick('otc', 'Laxatives');
  }
  if (/motion sickness|bonamine|meclizine|dramamine/.test(text)) {
    return pick('otc', 'Motion Sickness Medicines');
  }
  if (/diatabs|loperamide|imodium|ercefuryl|anti-diarrheal/.test(text)) {
    return pick('otc', 'Anti-Diarrheal Medicines');
  }
  if (/antacid|kremil|gaviscon|simeco|maalox|omeprazole/.test(text)) {
    return pick('otc', 'Antacids');
  }
  if (/decongestant|disudrin|nasatapp|neozep|sinutab|phenylephrine/.test(text)) {
    return pick('otc', 'Decongestants');
  }
  if (/solmux|mucosolvan|robitussin|tuseran|sinecod|cough|ambroxol|carbocisteine/.test(text)) {
    return pick('otc', 'Cough Syrups');
  }
  if (/cold|flu/.test(text)) {
    return pick('otc', 'Cold & Flu Medicines');
  }
  if (catLower.includes('gastrointestinal')) {
    return pick('otc', 'Antacids');
  }
  if (catLower.includes('respiratory')) {
    return pick('otc', 'Cold & Flu Medicines');
  }

  return pick('otc', 'Paracetamol');
}
