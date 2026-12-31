import type { Platform } from '../sim/types'

export const PLATFORMS: Platform[] = [
  // United States
  p('ohio', 'USS Ohio (SSBN)', 'United States Navy', 'US', 'SSBN', 'Ohio', 25, 6, 240, 4, 0, 20, 118, 138, 1.05, 18750, 155, ['mk48', 'mk48', 'mk48', 'decoy'], '~25 kt, 4 torpedo tubes, 20 SLBM tubes after treaty conversion.', '1981–'),
  p('columbia', 'USS Columbia (SSBN)', 'United States Navy', 'US', 'SSBN', 'Columbia', 25, 5, 240, 4, 0, 16, 112, 132, 1.15, 20810, 155, ['mk48', 'mk48', 'mk48', 'decoy'], 'Electric-drive SSBN, 16 SLBM tubes.', '2020s–'),
  p('los-angeles', 'USS Los Angeles (SSN)', 'United States Navy', 'US', 'SSN', 'Los Angeles', 32, 8, 290, 4, 12, 0, 122, 145, 1.0, 6900, 140, ['mk48', 'mk48', 'harpoon', 'tomahawk'], '30+ kt, 4 tubes, later boats VLS.', '1976–'),
  p('seawolf', 'USS Seawolf (SSN)', 'United States Navy', 'US', 'SSN', 'Seawolf', 35, 8, 490, 8, 0, 0, 114, 140, 1.2, 9100, 140, ['mk48', 'mk48', 'mk48', 'tomahawk'], 'high speed, deep diving, 8 tubes.', '1997–'),
  p('virginia', 'USS Virginia (SSN)', 'United States Navy', 'US', 'SSN', 'Virginia', 28, 6, 250, 4, 12, 0, 112, 136, 1.2, 7900, 135, ['mk48', 'mk48', 'tomahawk', 'harpoon'], 'About 28 kt.', '2004–'),

  // United Kingdom
  p('vanguard', 'HMS Vanguard', 'Royal Navy', 'UK', 'SSBN', 'Vanguard', 25, 5, 240, 4, 0, 16, 116, 136, 1.1, 15900, 135, ['spearfish', 'spearfish', 'spearfish', 'decoy'], '16 Trident tubes, 4 torpedo tubes.', '1993–'),
  p('dreadnought', 'HMS Dreadnought', 'Royal Navy', 'UK', 'SSBN', 'Dreadnought', 25, 5, 240, 4, 0, 12, 110, 130, 1.2, 17200, 130, ['spearfish', 'spearfish', 'spearfish', 'decoy'], 'Successor SSBN, 12 missile tubes.', '2030s'),
  p('trafalgar', 'HMS Trafalgar', 'Royal Navy', 'UK', 'SSN', 'Trafalgar', 30, 7, 300, 5, 0, 0, 120, 142, 1.05, 5200, 130, ['spearfish', 'spearfish', 'tomahawk', 'harpoon'], '30 kt, 5 tubes.', '1983–'),
  p('astute', 'HMS Astute', 'Royal Navy', 'UK', 'SSN', 'Astute', 30, 6, 300, 6, 0, 0, 110, 134, 1.25, 7400, 98, ['spearfish', 'spearfish', 'tomahawk', 'harpoon'], '29–30 kt, 6 tubes, Spearfish and Tomahawk.', '2010–'),

  // France
  p('triomphant', 'Le Triomphant', 'Marine nationale', 'FR', 'SSBN', 'Triomphant', 25, 5, 300, 4, 0, 16, 114, 134, 1.15, 14300, 110, ['f21', 'f21', 'exocet', 'decoy'], '16 M51 tubes.', '1997–'),
  p('rubis', 'Rubis', 'Marine nationale', 'FR', 'SSN', 'Rubis', 25, 6, 300, 4, 0, 0, 124, 144, 0.95, 2670, 70, ['f21', 'f21', 'exocet', 'decoy'], 'compact SSN.', '1983–'),
  p('suffren', 'Suffren', 'Marine nationale', 'FR', 'SSN', 'Suffren', 27, 6, 350, 4, 0, 0, 112, 134, 1.2, 5300, 65, ['f21', 'f21', 'exocet', 'nsm'], 'Barracuda-class SSN.', '2020–'),

  // Russia
  p('delta-iv', 'K-114 Tula (Delta IV)', 'Russian Navy', 'RU', 'SSBN', 'Delta IV', 24, 6, 320, 4, 0, 16, 128, 148, 0.9, 18200, 135, ['ugst', 'ugst', 'type53', 'russian-decoy'], 'Project 667BDRM.', '1984–'),
  p('typhoon', 'Dmitriy Donskoy (Typhoon)', 'Russian Navy', 'RU', 'SSBN', 'Typhoon', 25, 6, 400, 6, 0, 20, 126, 148, 0.95, 48000, 160, ['ugst', 'ugst', 'type53', 'russian-decoy'], 'Project 941, very large hull.', '1981–'),
  p('borei', 'Yury Dolgorukiy (Borei)', 'Russian Navy', 'RU', 'SSBN', 'Borei', 29, 6, 400, 6, 0, 16, 116, 138, 1.1, 24000, 107, ['ugst', 'ugst', 'kalibr', 'russian-decoy'], 'Project 955.', '2013–'),
  p('akula', 'Akula', 'Russian Navy', 'RU', 'SSN', 'Akula', 33, 7, 480, 8, 0, 0, 118, 142, 1.05, 12700, 73, ['ugst', 'ugst', 'kalibr', 'russian-decoy'], 'Project 971, quieter than earlier Soviet SSNs.', '1984–'),
  p('victor-iii', 'Victor III', 'Russian Navy', 'RU', 'SSN', 'Victor III', 30, 8, 400, 6, 0, 0, 130, 150, 0.85, 7250, 100, ['ugst', 'type53', 'type53', 'russian-decoy'], 'Project 671RTM.', '1979–'),
  p('yasen', 'Severodvinsk (Yasen)', 'Russian Navy', 'RU', 'SSGN', 'Yasen', 31, 6, 450, 8, 8, 0, 112, 136, 1.15, 13800, 90, ['ugst', 'ugst', 'kalibr', 'kalibr'], 'Project 885.', '2014–'),
  p('oscar-ii', 'Oscar II', 'Russian Navy', 'RU', 'SSGN', 'Oscar II', 32, 8, 420, 4, 24, 0, 124, 146, 0.95, 18300, 107, ['ugst', 'ugst', 'kalibr', 'russian-decoy'], 'Project 949A cruise-missile submarine.', '1986–'),
  p('kilo', 'Kilo', 'Russian Navy', 'RU', 'SSK', 'Kilo', 20, 4, 300, 6, 0, 0, 118, 140, 0.9, 3100, 52, ['ugst', 'ugst', 'kalibr', 'russian-decoy'], 'Project 877/636 diesel-electric.', '1980–'),
  p('lada', 'Lada', 'Russian Navy', 'RU', 'SSK', 'Lada', 21, 4, 300, 6, 0, 0, 114, 136, 1.0, 2700, 35, ['ugst', 'kalibr', 'ugst', 'russian-decoy'], 'Project 677.', '2010–'),

  // China
  p('jin', 'Type 094 Jin', 'PLAN', 'CN', 'SSBN', 'Jin', 26, 6, 300, 6, 0, 12, 128, 148, 0.9, 11000, 140, ['yu6', 'yu6', 'yj18', 'decoy'], 'Type 094.', '2007–'),
  p('shang', 'Type 093 Shang', 'PLAN', 'CN', 'SSN', 'Shang', 30, 7, 300, 6, 0, 0, 124, 146, 0.95, 7000, 100, ['yu6', 'yu6', 'yj18', 'decoy'], 'Type 093.', '2006–'),
  p('han', 'Type 091 Han', 'PLAN', 'CN', 'SSN', 'Han', 25, 8, 300, 6, 0, 0, 136, 154, 0.75, 5500, 75, ['yu6', 'yu6', 'decoy', 'decoy'], 'first-generation PLAN SSN, noisier.', '1974–'),
  p('song', 'Type 039 Song', 'PLAN', 'CN', 'SSK', 'Song', 22, 4, 300, 6, 0, 0, 120, 140, 0.9, 2250, 60, ['yu6', 'yu6', 'yj18', 'decoy'], 'Type 039.', '1999–'),
  p('yuan', 'Type 039A Yuan', 'PLAN', 'CN', 'SSK-AIP', 'Yuan', 20, 4, 300, 6, 0, 0, 114, 136, 1.0, 3600, 58, ['yu6', 'yu6', 'yj18', 'decoy'], 'AIP Yuan class.', '2006–'),

  // India, Japan, Europe, others
  p('arihant', 'INS Arihant', 'Indian Navy', 'IN', 'SSBN', 'Arihant', 24, 6, 300, 6, 0, 4, 124, 144, 0.9, 6000, 95, ['yu6', 'yu6', 'decoy', 'decoy'], 'Indian SSBN.', '2016–'),
  p('kalvari', 'INS Kalvari', 'Indian Navy', 'IN', 'SSK', 'Kalvari', 20, 4, 300, 6, 0, 0, 114, 136, 1.05, 1775, 31, ['f21', 'f21', 'exocet', 'decoy'], 'Scorpène-derived SSK.', '2017–'),
  p('soryu', 'JS Sōryū', 'JMSDF', 'JP', 'SSK-AIP', 'Sōryū', 20, 4, 300, 6, 0, 0, 112, 134, 1.15, 4200, 65, ['type89', 'type89', 'harpoon', 'decoy'], 'AIP Sōryū.', '2009–'),
  p('taigei', 'JS Taigei', 'JMSDF', 'JP', 'SSK', 'Taigei', 20, 4, 300, 6, 0, 0, 110, 132, 1.2, 4300, 70, ['type89', 'type89', 'harpoon', 'decoy'], 'lithium-ion SSK.', '2022–'),
  p('type212', 'U-32 (Type 212A)', 'German Navy', 'DE', 'SSK-AIP', 'Type 212A', 20, 4, 250, 6, 0, 0, 108, 130, 1.2, 1830, 27, ['dm2a4', 'dm2a4', 'dm2a4', 'decoy'], 'fuel-cell AIP, very quiet.', '2005–'),
  p('type214', 'Type 214', 'Hellenic / export', 'GR', 'SSK-AIP', 'Type 214', 20, 4, 250, 8, 0, 0, 110, 132, 1.15, 1860, 27, ['dm2a4', 'dm2a4', 'harpoon', 'decoy'], 'Export AIP design.', '2007–'),
  p('todaro', 'Scirè (Type 212)', 'Marina Militare', 'IT', 'SSK-AIP', 'Todaro', 20, 4, 250, 6, 0, 0, 108, 130, 1.2, 1830, 27, ['blackshark', 'blackshark', 'blackshark', 'decoy'], 'Italian Type 212.', '2006–'),
  p('collins', 'HMAS Collins', 'Royal Australian Navy', 'AU', 'SSK', 'Collins', 20, 4, 250, 6, 0, 0, 118, 140, 1.0, 3400, 58, ['mk48', 'mk48', 'harpoon', 'decoy'], '', '1996–'),
  p('dolphin', 'INS Dolphin', 'Israeli Navy', 'IL', 'SSK', 'Dolphin', 20, 4, 250, 6, 0, 0, 114, 136, 1.05, 1900, 35, ['dm2a4', 'dm2a4', 'harpoon', 'decoy'], '', '1999–'),
  p('kss3', 'ROKS Dosan Ahn Changho', 'ROK Navy', 'KR', 'SSK', 'KSS-III', 20, 4, 300, 6, 6, 0, 112, 134, 1.15, 3700, 50, ['type89', 'type89', 'harpoon', 'decoy'], 'KSS-III.', '2021–'),
  p('gotland', 'HSwMS Gotland', 'Swedish Navy', 'SE', 'SSK-AIP', 'Gotland', 20, 4, 250, 4, 0, 0, 108, 130, 1.2, 1600, 32, ['tp62', 'tp62', 'tp62', 'decoy'], 'Stirling AIP.', '1996–'),
  p('romeo-kp', 'North Korean Romeo-type', 'Korean People\'s Navy', 'KP', 'SSK', 'Romeo (local)', 13, 3, 200, 8, 0, 0, 138, 154, 0.65, 1830, 54, ['type53', 'type53', 'decoy', 'decoy'], 'Ageing diesel boats.', '1970s–'),
  p('sinpo', 'Sinpo-class', 'Korean People\'s Navy', 'KP', 'SSK', 'Sinpo', 16, 4, 200, 4, 0, 1, 130, 148, 0.7, 2000, 40, ['type53', 'type53', 'decoy', 'decoy'], 'North Korean ballistic-missile capable boat.', '2010s–'),
  p('fateh', 'IRIS Fateh', 'Islamic Republic of Iran Navy', 'IR', 'SSK', 'Fateh', 14, 3, 200, 4, 0, 0, 128, 146, 0.75, 600, 20, ['type53', 'type53', 'decoy', 'decoy'], 'Coastal submarine.', '2019–'),
  p('kilo-ir', 'IRIS Tareq (Kilo)', 'Islamic Republic of Iran Navy', 'IR', 'SSK', 'Kilo', 17, 4, 240, 6, 0, 0, 120, 142, 0.85, 3100, 52, ['type53', 'type53', 'decoy', 'decoy'], 'Export Kilo.', '1992–'),
  p('walrus', 'HNLMS Walrus', 'Royal Netherlands Navy', 'NL', 'SSK', 'Walrus', 20, 4, 300, 4, 0, 0, 114, 136, 1.05, 2800, 55, ['mk48', 'mk48', 'harpoon', 'decoy'], '', '1990–'),
  p('ula', 'HNoMS Ula', 'Royal Norwegian Navy', 'NO', 'SSK', 'Ula', 23, 4, 250, 8, 0, 0, 112, 134, 1.1, 1150, 21, ['dm2a4', 'dm2a4', 'dm2a4', 'decoy'], 'Ula-class SSK.', '1989–'),
  p('s80', 'Isaac Peral (S-80)', 'Spanish Navy', 'ES', 'SSK-AIP', 'S-80', 19, 4, 300, 6, 0, 0, 112, 134, 1.1, 3000, 32, ['dm2a4', 'dm2a4', 'harpoon', 'decoy'], '', '2023–'),
  p('riachuelo', 'Riachuelo', 'Brazilian Navy', 'BR', 'SSK', 'Riachuelo', 21, 4, 300, 6, 0, 0, 114, 136, 1.05, 1900, 32, ['f21', 'f21', 'exocet', 'decoy'], 'Scorpène-derived SSK.', '2022–'),
  p('agosta-pk', 'PNS Khalid (Agosta 90B)', 'Pakistan Navy', 'PK', 'SSK-AIP', 'Agosta 90B', 20, 4, 300, 4, 0, 0, 116, 138, 0.95, 2050, 36, ['f21', 'exocet', 'f21', 'decoy'], '', '1999–'),
  p('sauro', 'Sauro-class SSK', 'Marina Militare', 'IT', 'SSK', 'Sauro', 19, 4, 250, 6, 0, 0, 122, 142, 0.9, 1650, 50, ['blackshark', 'blackshark', 'decoy', 'decoy'], 'Older Italian SSK.', '1980–'),
  p('type209', 'Type 209 (generic)', 'Export', 'TR', 'SSK', 'Type 209', 22, 4, 250, 8, 0, 0, 120, 142, 0.9, 1400, 30, ['dm2a4', 'harpoon', 'dm2a4', 'decoy'], 'Widely exported SSK.', '1970s–'),
  p('sierra', 'Sierra II', 'Russian Navy', 'RU', 'SSN', 'Sierra II', 32, 7, 550, 8, 0, 0, 120, 142, 1.0, 9100, 61, ['ugst', 'ugst', 'kalibr', 'russian-decoy'], 'Titanium-hull SSN.', '1990–'),
  p('improved-kilo', 'Improved Kilo', 'Russian Navy', 'RU', 'SSK', 'Kilo 636.3', 20, 3, 300, 6, 0, 0, 112, 136, 1.0, 3950, 52, ['ugst', 'kalibr', 'ugst', 'russian-decoy'], 'quieter later Kilo.', '2014–'),
]

function p(
  id: string,
  name: string,
  navy: string,
  nation: Platform['nation'],
  hull: Platform['hull'],
  className: string,
  maxSpeedKt: number,
  quietSpeedKt: number,
  maxDepthM: number,
  tubes: number,
  vls: number,
  slbmTubes: number,
  noiseQuietDb: number,
  noiseFlankDb: number,
  sensorQuality: number,
  displacementT: number,
  crew: number,
  defaultLoadout: string[],
  notes: string,
  inService: string,
): Platform {
  return {
    id, name, navy, nation, hull, className, maxSpeedKt, quietSpeedKt, maxDepthM,
    tubes, vls, slbmTubes, noiseQuietDb, noiseFlankDb, sensorQuality, displacementT,
    crew, defaultLoadout, notes, inService,
  }
}

export const PLATFORM_BY_ID: Record<string, Platform> = Object.fromEntries(PLATFORMS.map((x) => [x.id, x]))

export const DEFAULT_OWN_PLATFORM = 'astute'
