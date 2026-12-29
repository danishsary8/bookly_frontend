export interface ProvinceOption {
  code: string;
  nameEn: string;
  nameKm: string;
  nameZh: string;
  area: "phnom_penh" | "provinces";
  daysMin: number;
  daysMax: number;
  feeUsd: string;
}

export const CAMBODIA_PROVINCES: ProvinceOption[] = [
  { code: "phnom_penh", nameEn: "Phnom Penh", nameKm: "ភ្នំពេញ", nameZh: "金边", area: "phnom_penh", daysMin: 1, daysMax: 2, feeUsd: "1.50" },
  { code: "kandal", nameEn: "Kandal", nameKm: "កណ្តាល", nameZh: "干拉省", area: "provinces", daysMin: 1, daysMax: 2, feeUsd: "2.00" },
  { code: "siem_reap", nameEn: "Siem Reap", nameKm: "សៀមរាប", nameZh: "暹粒省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "battambang", nameEn: "Battambang", nameKm: "បាត់ដំបង", nameZh: "马德望省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "preah_sihanouk", nameEn: "Preah Sihanouk", nameKm: "ព្រះសីហនុ", nameZh: "西哈努克省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "kampot", nameEn: "Kampot", nameKm: "កំពត", nameZh: "贡布省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "kep", nameEn: "Kep", nameKm: "កែប", nameZh: "白马省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "kampong_cham", nameEn: "Kampong Cham", nameKm: "កំពង់ចាម", nameZh: "磅湛省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "kampong_chhnang", nameEn: "Kampong Chhnang", nameKm: "កំពង់ឆ្នាំង", nameZh: "磅清扬省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "kampong_speu", nameEn: "Kampong Speu", nameKm: "កំពង់ស្ពឺ", nameZh: "实居省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "kampong_thom", nameEn: "Kampong Thom", nameKm: "កំពង់ធំ", nameZh: "磅同省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "koh_kong", nameEn: "Koh Kong", nameKm: "កោះកុង", nameZh: "国公省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "kratie", nameEn: "Kratie", nameKm: "ក្រចេះ", nameZh: "桔井省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "preah_vihear", nameEn: "Preah Vihear", nameKm: "ព្រះវិហារ", nameZh: "柏威夏省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "pursat", nameEn: "Pursat", nameKm: "ពោធិ៍សាត់", nameZh: "菩萨省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "prey_veng", nameEn: "Prey Veng", nameKm: "ព្រៃវែង", nameZh: "波萝勉省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "svay_rieng", nameEn: "Svay Rieng", nameKm: "ស្វាយរៀង", nameZh: "柴桢省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "takeo", nameEn: "Takeo", nameKm: "តាកែវ", nameZh: "茶胶省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "tboung_khmum", nameEn: "Tboung Khmum", nameKm: "ត្បូងឃ្មុំ", nameZh: "特本克蒙省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "banteay_meanchey", nameEn: "Banteay Meanchey", nameKm: "បន្ទាយមានជ័យ", nameZh: "班迭棉吉省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "oddar_meanchey", nameEn: "Oddar Meanchey", nameKm: "ឧត្តរមានជ័យ", nameZh: "奥多棉吉省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "pailin", nameEn: "Pailin", nameKm: "ប៉ៃលិន", nameZh: "拜林省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "stung_treng", nameEn: "Stung Treng", nameKm: "ស្ទឹងត្រែង", nameZh: "上丁省", area: "provinces", daysMin: 2, daysMax: 3, feeUsd: "3.00" },
  { code: "mondulkiri", nameEn: "Mondulkiri", nameKm: "មណ្ឌលគិរី", nameZh: "蒙多基里省", area: "provinces", daysMin: 3, daysMax: 4, feeUsd: "3.50" },
  { code: "ratanakiri", nameEn: "Ratanakiri", nameKm: "រតនគិរី", nameZh: "拉达那基里省", area: "provinces", daysMin: 3, daysMax: 4, feeUsd: "3.50" },
];

export function findProvince(nameOrCode: string | null | undefined): ProvinceOption | undefined {
  if (!nameOrCode) return undefined;
  const clean = nameOrCode.toLowerCase().replace(/[\s\-_.]+/g, "");
  const cleanZh = clean.replace(/[省市]$/u, "");
  return CAMBODIA_PROVINCES.find(
    (p) =>
      p.code.replace(/_/g, "") === clean ||
      p.nameEn.toLowerCase().replace(/[\s\-_.]+/g, "") === clean ||
      p.nameKm.replace(/[\s\-_.]+/g, "") === clean ||
      p.nameZh === clean ||
      p.nameZh.replace(/[省市]$/u, "") === cleanZh ||
      (p.code === "preah_sihanouk" && (cleanZh === "西港" || cleanZh === "磅逊")),
  );
}

// Localize the API's English province name into Khmer or Simplified Chinese when chosen.
export function provinceLabel(codeOrName: string | null | undefined, fallback: string, lang: "en" | "km" | "zh-CN"): string {
  if (lang === "km") return findProvince(codeOrName)?.nameKm ?? findProvince(fallback)?.nameKm ?? fallback;
  if (lang === "zh-CN") return findProvince(codeOrName)?.nameZh ?? findProvince(fallback)?.nameZh ?? fallback;
  return fallback;
}
