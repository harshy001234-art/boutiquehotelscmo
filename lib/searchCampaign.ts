export const markets = {
  "2840":"United States", "2124":"Canada", "2826":"United Kingdom", "2036":"Australia",
  "2356":"India", "2276":"Germany", "2250":"France", "2380":"Italy", "2724":"Spain",
  "2784":"United Arab Emirates", "2702":"Singapore", "2554":"New Zealand",
};
export type AdsAccount = { id: string; currencyCode: string; timeZone: string; descriptiveName?: string };
export type SearchPlan = {
  account: string; market: string; currency: string; amount: string; from: string; until: string;
  keywords: string[]; copy: string[]; event: string; hotel: string; date: string;
};
export const landingPage = (hotel: string, event: string) =>
  "https://boutiquehotelscmo.com/stays/hotel/" + encodeURIComponent(hotel) +
  "?utm_source=google&utm_medium=cpc&utm_campaign=" + encodeURIComponent(event);

export function validPlan(p: SearchPlan, account: AdsAccount) {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: account.timeZone }).format(new Date());
  const dateOk = (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
  const clean = (s: string, n: number) => typeof s === "string" && !!s.trim() && s.length <= n;
  return account.currencyCode === p.currency && Object.hasOwn(markets, p.market) &&
    typeof p.amount === "string" && /^\d{1,8}(\.\d{1,2})?$/.test(p.amount) && +p.amount > 0 &&
    dateOk(p.from) && dateOk(p.until) && p.from >= today && p.from <= p.until && p.until <= p.date &&
    Array.isArray(p.copy) && p.copy.length === 5 && p.copy.every((v,i) => clean(v,i<3?30:90)) &&
    Array.isArray(p.keywords) && p.keywords.length > 0 && p.keywords.length <= 50 &&
    p.keywords.every(k => clean(k,80) && k.trim().split(/\s+/).length <= 10);
}

export function operations(p: SearchPlan, name: string) {
  const root = "customers/" + p.account;
  const budget = root + "/campaignBudgets/-1";
  const campaign = root + "/campaigns/-2";
  const group = root + "/adGroups/-3";
  const asset = (text: string) => ({ text: text.trim() });
  return [
    { campaignBudgetOperation: { create: { resourceName: budget, explicitlyShared: false,
      deliveryMethod:"STANDARD", amountMicros: String(Math.round(Number(p.amount)*1e6)) } } },
    { campaignOperation: { create: { resourceName:campaign, name, campaignBudget:budget,
      status:"ENABLED", advertisingChannelType:"SEARCH", targetSpend:{},
      containsEuPoliticalAdvertising:"DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
      startDateTime:p.from+" 00:00:00", endDateTime:p.until+" 23:59:59",
      geoTargetTypeSetting:{ positiveGeoTargetType:"PRESENCE" },
      networkSettings:{ targetGoogleSearch:true, targetSearchNetwork:false, targetContentNetwork:false, targetPartnerSearchNetwork:false },
    } } },
    { campaignCriterionOperation:{ create:{ campaign, location:{ geoTargetConstant:"geoTargetConstants/"+p.market } } } },
    { campaignCriterionOperation:{ create:{ campaign, language:{ languageConstant:"languageConstants/1000" } } } },
    { adGroupOperation:{ create:{ resourceName:group, campaign, name:"Event stays", type:"SEARCH_STANDARD", status:"ENABLED" } } },
    ...p.keywords.map(text => ({ adGroupCriterionOperation:{ create:{ adGroup:group, status:"ENABLED", keyword:{ text, matchType:"PHRASE" } } } })),
    { adGroupAdOperation:{ create:{ adGroup:group, status:"ENABLED", ad:{
      finalUrls:[landingPage(p.hotel,p.event)],
      responsiveSearchAd:{ headlines:p.copy.slice(0,3).map(asset), descriptions:p.copy.slice(3).map(asset) },
    } } } },
  ];
}
