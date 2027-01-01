/**
 * Fare schemes, checked 2026-12-26. Update this file when a scheme changes.
 * `confidence: 'check'` marks rules found only in secondary or old sources.
 */
import type { Mode } from './types'

export type SchemeId = 'tpass-bus' | 'tpass-intercity' | 'tpass-metro' | 'tpass-tra' | 'metro' | 'ntmetro' | 'tcmetro' | 'tra'

export interface Scheme {
  id: SchemeId
  name: string
  mode: Mode
  /** Rides needed and rebate percentage, ascending. */
  tiers?: { rides: number; percent: number }[]
  /** Fixed amount for every full step of fares. */
  step?: { spend: number; reward: number }
  rounding: 'ceil' | 'round'
  tpass?: true
  /** Day of the following month the rebate opens. */
  openDay: number
  expires: { months: number } | 'next-jan-31'
  claim: string
  confidence: 'ok' | 'check'
  note?: string
  source: string
}

export const TPASS_CAP = 2500
const TPASS_SOURCE = 'https://www.tpass.tw/news/86'
const TPASS_CLAIM = '四大超商櫃台、北捷悠遊卡加值機，或悠遊付 App 靠卡領取'
const BUS_TIERS = [
  { rides: 11, percent: 15 },
  { rides: 31, percent: 30 },
]
const RAIL_TIERS = [{ rides: 11, percent: 2 }]
const tpass = { rounding: 'ceil', tpass: true, openDay: 25, expires: { months: 12 }, claim: TPASS_CLAIM, confidence: 'ok', source: TPASS_SOURCE } as const

export const SCHEMES: Scheme[] = [
  { id: 'tpass-bus', name: 'TPASS 2.0 公車客運', mode: 'bus', tiers: BUS_TIERS, ...tpass },
  {
    id: 'tpass-intercity',
    name: 'TPASS 2.0+ 國道客運',
    mode: 'intercity',
    tiers: [
      { rides: 2, percent: 15 },
      { rides: 4, percent: 30 },
    ],
    ...tpass,
    note: '限 91 條指定的中長途路線',
  },
  { id: 'tpass-metro', name: 'TPASS 2.0 台北捷運加碼', mode: 'metro', tiers: RAIL_TIERS, ...tpass },
  { id: 'tpass-tra', name: 'TPASS 2.0 台鐵加碼', mode: 'tra', tiers: RAIL_TIERS, ...tpass },
  {
    id: 'metro',
    name: '台北捷運常客優惠',
    mode: 'metro',
    tiers: [
      { rides: 11, percent: 5 },
      { rides: 21, percent: 10 },
      { rides: 41, percent: 15 },
    ],
    rounding: 'round',
    openDay: 1,
    expires: { months: 12 },
    claim: '免登錄，次月第一次進出北捷閘門時自動加值',
    confidence: 'ok',
    source: 'https://www.metro.taipei/cp.aspx?n=AB56163F79ECB2C2',
  },
  {
    id: 'ntmetro',
    name: '新北捷運輕軌回饋',
    mode: 'ntmetro',
    step: { spend: 200, reward: 50 },
    rounding: 'round',
    openDay: 1,
    expires: 'next-jan-31',
    claim: '到輕軌站的售卡加值機，選「現金回饋」',
    confidence: 'check',
    note: '每滿 200 元回饋 50 元',
    source: 'https://www.managertoday.com.tw/articles/view/72790',
  },
  {
    id: 'tcmetro',
    name: '台中捷運捷粉回饋',
    mode: 'tcmetro',
    tiers: [
      { rides: 30, percent: 10 },
      { rides: 40, percent: 20 },
      { rides: 50, percent: 25 },
      { rides: 60, percent: 30 },
    ],
    rounding: 'round',
    openDay: 4,
    expires: { months: 6 },
    claim: '到中捷車站加值售票機或票卡查詢機靠卡',
    confidence: 'check',
    note: '級距來自 2022 年公告，領取前請向中捷確認',
    source: 'https://www.tmrt.com.tw/announcement/draft-news/detail?id=b2243c69-5755-4d5d-9e21-f2930ff70d15',
  },
  {
    id: 'tra',
    name: '台鐵常客優惠',
    mode: 'tra',
    tiers: [
      { rides: 11, percent: 10 },
      { rides: 21, percent: 15 },
      { rides: 41, percent: 20 },
    ],
    rounding: 'round',
    openDay: 1,
    expires: { months: 6 },
    claim: '免登錄，領取方式請洽台鐵車站',
    confidence: 'check',
    note: '級距來自媒體整理，請以台鐵公告為準',
    source: 'https://www.managertoday.com.tw/articles/view/72790',
  },
]

export interface Pass {
  id: string
  name: string
  price: number
  /** Price and condition for residents, when cheaper. */
  resident?: { price: number; city: string }
  cities: string[]
  modes: Mode[]
}

/** YouBike is left out of `modes`: passes cover the first 30 minutes only. */
export const PASSES: Pass[] = [
  { id: 'north', name: '基北北桃都會通', price: 1200, cities: ['台北市', '新北市', '基隆市', '桃園市'], modes: ['metro', 'ntmetro', 'tymetro', 'bus', 'tra'] },
  { id: 'keelung', name: '基隆市定期票', price: 288, cities: ['基隆市'], modes: ['bus', 'tra'] },
  { id: 'yilan', name: '宜蘭縣月票', price: 750, cities: ['宜蘭縣'], modes: ['bus', 'tra'] },
  { id: 'yilan-taipei', name: '北宜月票', price: 1800, cities: ['宜蘭縣', '台北市'], modes: ['intercity', 'tra'] },
  { id: 'yilan-north', name: '宜蘭＋基北北桃', price: 2300, cities: ['宜蘭縣', '台北市', '新北市', '基隆市', '桃園市'], modes: ['metro', 'ntmetro', 'tymetro', 'bus', 'tra', 'intercity'] },
  { id: 'hsinchu', name: '竹竹月票', price: 288, cities: ['新竹市', '新竹縣'], modes: ['bus'] },
  { id: 'hsinchu-miaoli', name: '竹竹苗月票', price: 699, cities: ['新竹市', '新竹縣', '苗栗縣'], modes: ['bus', 'tra'] },
  { id: 'taoyuan-hsinchu', name: '桃竹竹月票', price: 799, cities: ['桃園市', '新竹市', '新竹縣'], modes: ['bus', 'tra', 'tymetro'] },
  { id: 'taoyuan-miaoli', name: '桃竹竹苗月票', price: 1200, cities: ['桃園市', '新竹市', '新竹縣', '苗栗縣'], modes: ['bus', 'tra', 'tymetro'] },
  { id: 'taichung', name: '台中市月票', price: 599, resident: { price: 299, city: '台中市民' }, cities: ['台中市'], modes: ['tcmetro', 'bus', 'tra'] },
  { id: 'central', name: '中彰投苗月票', price: 999, resident: { price: 699, city: '台中市民' }, cities: ['台中市', '彰化縣', '南投縣', '苗栗縣'], modes: ['tcmetro', 'bus', 'tra'] },
  { id: 'changhua', name: '彰化縣月票', price: 699, cities: ['彰化縣'], modes: ['bus', 'tra'] },
  { id: 'nantou', name: '南投縣月票', price: 699, cities: ['南投縣'], modes: ['bus', 'tra'] },
  { id: 'yunlin', name: '雲林縣月票', price: 199, cities: ['雲林縣'], modes: ['bus', 'tra'] },
  { id: 'chiayi', name: '嘉義縣市月票', price: 399, cities: ['嘉義市', '嘉義縣'], modes: ['bus', 'tra'] },
  { id: 'tainan-bus', name: '台南公車月票', price: 299, cities: ['台南市'], modes: ['bus'] },
  { id: 'tainan', name: '台南公車＋台鐵月票', price: 399, cities: ['台南市'], modes: ['bus', 'tra'] },
  { id: 'kaohsiung', name: '高雄市月票', price: 399, cities: ['高雄市'], modes: ['khmetro', 'bus', 'tra'] },
  { id: 'pingtung-bus', name: '屏東公車月票', price: 299, cities: ['屏東縣'], modes: ['bus'] },
  { id: 'pingtung', name: '屏東公車＋台鐵月票', price: 399, cities: ['屏東縣'], modes: ['bus', 'tra'] },
  { id: 'south', name: '南高屏月票', price: 999, cities: ['台南市', '高雄市', '屏東縣'], modes: ['khmetro', 'bus', 'tra'] },
  { id: 'hualien', name: '花蓮縣月票', price: 199, cities: ['花蓮縣'], modes: ['bus'] },
  { id: 'taitung', name: '台東縣月票', price: 299, cities: ['台東縣'], modes: ['bus'] },
  { id: 'penghu', name: '澎湖公車月票', price: 210, cities: ['澎湖縣'], modes: ['bus'] },
]
export const PASS_SOURCE =
  'https://www.housefeel.com.tw/article/%E4%BA%A4%E9%80%9A%E6%9C%88%E7%A5%A8-%E5%85%AC%E5%85%B1%E9%81%8B%E8%BC%B8%E9%80%9A%E5%8B%A4%E6%9C%88%E7%A5%A8-%E4%BA%A4%E9%80%9A%E6%9C%88%E7%A5%A8%E9%80%9A%E5%8B%A4%E5%8D%A1/'

export const REGIONS = [
  { name: '北部', cities: ['台北市', '新北市', '基隆市', '桃園市', '新竹市', '新竹縣'] },
  { name: '中部', cities: ['苗栗縣', '台中市', '彰化縣', '南投縣', '雲林縣'] },
  { name: '南部', cities: ['嘉義市', '嘉義縣', '台南市', '高雄市', '屏東縣'] },
  { name: '東部離島', cities: ['宜蘭縣', '花蓮縣', '台東縣', '澎湖縣'] },
]

/**
 * Taipei Metro, New Taipei Metro and light rail with Taipei and New Taipei buses,
 * within 60 minutes either way, adult cards. A fixed amount, not half the fare.
 */
export const TRANSFER_DISCOUNT = 8
export const TRANSFER_SOURCE = 'https://www.metro.taipei/cp.aspx?n=CEF54168B23F73B4&s=9C19A1790ED1E5B4'

export interface BusFare {
  /** Adult fare by card: for one section, or within the basic distance. */
  price: number
  by: 'section' | 'distance'
  confidence: 'ok' | 'check'
}

/** City buses, checked 2027-01-01. `check` is from an operator, the media or a search summary. */
const BUS_FARES: Record<string, BusFare> = {
  台北市: { price: 15, by: 'section', confidence: 'ok' },
  新北市: { price: 15, by: 'section', confidence: 'ok' },
  高雄市: { price: 15, by: 'section', confidence: 'ok' },
  桃園市: { price: 18, by: 'distance', confidence: 'check' },
  台中市: { price: 15, by: 'distance', confidence: 'check' },
  台南市: { price: 18, by: 'distance', confidence: 'check' },
  新竹市: { price: 15, by: 'section', confidence: 'check' },
  宜蘭縣: { price: 15, by: 'distance', confidence: 'check' },
}

export function busFare(city: string, resident: boolean): BusFare {
  const fare = BUS_FARES[city] ?? { price: 15, by: 'distance', confidence: 'check' }
  // Taichung residents ride the first 10 km free, so a pass saves them nothing there.
  return city === '台中市' && resident ? { ...fare, price: 0 } : fare
}
