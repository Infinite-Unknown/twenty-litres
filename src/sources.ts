export interface Source { short: string; title: string; url: string; detail: string }

export const SOURCES: Record<string, Source> = {
  'epa-shower': {
    short: 'US EPA',
    title: 'US EPA WaterSense, Showerheads',
    url: 'https://www.epa.gov/watersense/showerheads',
    detail: 'Standard showerheads use 2.5 gallons (9.5 L) a minute; WaterSense labelled ones no more than 2.0 gallons (7.6 L).',
  },
  'epa-toilet': {
    short: 'US EPA',
    title: 'US EPA WaterSense, Residential Toilets',
    url: 'https://www.epa.gov/watersense/residential-toilets',
    detail: 'Federal standard of 1.6 gallons (6.1 L) a flush; WaterSense labelled toilets use 1.28 gallons (4.8 L).',
  },
  'epa-faucet': {
    short: 'US EPA',
    title: 'US EPA WaterSense, Bathroom Faucets',
    url: 'https://www.epa.gov/watersense/bathroom-faucets',
    detail: 'Standard flow of 2.2 gallons (8.3 L) a minute; WaterSense labelled faucets a maximum of 1.5 gallons (5.7 L).',
  },
  'energystar-washer': {
    short: 'ENERGY STAR',
    title: 'ENERGY STAR, Clothes Washers',
    url: 'https://www.energystar.gov/products/clothes_washers',
    detail: 'Certified full-size washers use 14 gallons (53 L) a load, a standard machine 20 gallons (76 L).',
  },
  'who-tn9': {
    short: 'WHO',
    title: 'WHO Technical Note 9, How much water is needed in emergencies (2013)',
    url: 'https://cdn.who.int/media/docs/default-source/wash-documents/who-tn-09-how-much-water-is-needed.pdf',
    detail: '20 litres a person a day is the minimum to realise essential levels of health and hygiene; 7.5 to 15 litres for survival (drinking 2.5 to 3 L, cooking 3 to 6 L).',
  },
  jmp: {
    short: 'WHO/UNICEF JMP',
    title: 'WHO/UNICEF Joint Monitoring Programme (2025), drinking water estimates 2000-2024, processed by Our World in Data',
    url: 'https://ourworldindata.org/grapher/drinking-water-service-coverage',
    detail: 'People using each service level. Original data https://washdata.org/data, licence CC BY-NC-SA 3.0 IGO; OWID processing CC BY 4.0.',
  },
};
