# Google Search campaigns for hotel events

## Hostinger configuration

Enable Google Ads API in the Google Cloud project for this integration. Configure the external OAuth audience and the https://www.googleapis.com/auth/adwords scope. For external hotel users, complete applicable Google verification and production publishing. Create a Web application OAuth client and register this exact redirect URI:

    https://boutiquehotelscmo.com/api/google-ads

Set the following server environment variables and restart the Node app. Keep secrets out of source control and client bundles.

- NEXT_PUBLIC_SITE_URL=https://boutiquehotelscmo.com (canonical HTTPS origin, also used for the callback)
- GOOGLE_ADS_CLIENT_ID (Web OAuth client)
- GOOGLE_ADS_CLIENT_SECRET (matching secret)

In the same Cloud project as the OAuth client, open Google Ads API Overview and apply for Explorer access for production accounts. Test Account Access alone cannot launch real campaigns. [Project-based access](https://developers.google.com/ads/blog/posts/2026/09/new-onboarding-experience-for-google-ads-api) replaces the developer-token header.

Use the canonical hostname for the dashboard. The destination is the published boutiquehotelscmo.com hotel page. With missing configuration, only the CSV workflow is offered.

## Owner workflow

Events → Create search ad → Connect Google Ads. The redirect restores the current draft in the same tab. A short-lived encrypted HttpOnly cookie holds the Google access token for this browser session. Disconnect clears that cookie. No refresh token is requested.

Select an active directly accessible advertiser account and target country. The first 30 accessible IDs are inspected. Manager-only access, test accounts and campaigns for political ads are not supported. Ads are English, Google Search only, phrase match, Maximize clicks, presence targeting. Check account time zone, daily average, currency, dates and final URL.

Validate runs Google Ads API v24 googleAds:mutate with validateOnly. Only the separate Approve & launch action submits an enabled campaign with a dedicated budget. Google controls serving, review and billing. Use Google Ads to pause or edit it. Changes to the event, hotel or plan after launch do not update the campaign.

The server reserves one launch per user, hotel, account, event and date. If the result is uncertain, look up the campaign name in Google Ads before reconciling the pending searchAdLaunches record. Never clear a pending reservation without confirming that Google did not create the campaign.

[Google Ads OAuth](https://developers.google.com/google-ads/api/docs/oauth/internals) · [Access levels](https://developers.google.com/google-ads/api/docs/api-policy/access-levels) · [Campaign settings](https://developers.google.com/google-ads/api/docs/campaigns/create-campaigns)
