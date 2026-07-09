import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()

    // Ensure user is authenticated
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { short_lived_token } = await request.json()

    if (!short_lived_token) {
      return NextResponse.json(
        { error: 'short_lived_token is required' },
        { status: 400 }
      )
    }

    const appId = process.env.NEXT_PUBLIC_META_APP_ID || process.env.META_APP_ID
    const appSecret = process.env.META_APP_SECRET

    if (!appId || !appSecret) {
      console.error('Missing META_APP_ID or META_APP_SECRET in environment variables')
      return NextResponse.json(
        { error: 'Server configuration error: missing Meta App credentials' },
        { status: 500 }
      )
    }

    // 1. Exchange the short-lived token for a long-lived token via Meta Graph API
    const exchangeResponse = await fetch(
      `https://graph.facebook.com/v19.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${short_lived_token}`,
      { method: 'GET' }
    )
    const exchangeData = await exchangeResponse.json()

    if (exchangeData.error) {
      console.error('Error exchanging token:', exchangeData.error)
      return NextResponse.json(
        { error: exchangeData.error.message || 'Failed to exchange token' },
        { status: 400 }
      )
    }

    const longLivedToken = exchangeData.access_token

    // 2. Crawl the Graph API to find all associated Phone Numbers
    const flattenedNumbers = []
    
    // 2a. Fetch Businesses
    const bizResponse = await fetch(`https://graph.facebook.com/v19.0/me/businesses?access_token=${longLivedToken}`)
    const bizData = await bizResponse.json()
    
    if (bizData.data && Array.isArray(bizData.data)) {
      for (const biz of bizData.data) {
        // 2b. Fetch WABAs for each Business
        const wabaResponse = await fetch(`https://graph.facebook.com/v19.0/${biz.id}/client_whatsapp_business_accounts?access_token=${longLivedToken}`)
        const wabaData = await wabaResponse.json()
        
        if (wabaData.data && Array.isArray(wabaData.data)) {
          for (const waba of wabaData.data) {
            // 2c. Fetch Phone Numbers for each WABA
            const phoneResponse = await fetch(`https://graph.facebook.com/v19.0/${waba.id}/phone_numbers?access_token=${longLivedToken}`)
            const phoneData = await phoneResponse.json()
            
            if (phoneData.data && Array.isArray(phoneData.data)) {
              for (const phone of phoneData.data) {
                flattenedNumbers.push({
                  phoneNumberId: phone.id,
                  displayPhoneNumber: phone.display_phone_number,
                  verifiedName: phone.verified_name,
                  wabaId: waba.id
                })
              }
            }
          }
        }
      }
    }

    // Also attempt to fetch WABAs directly on the user, in case they are not in a business manager but created one via embedded signup directly (edge case)
    if (flattenedNumbers.length === 0) {
      try {
        const directWabaResponse = await fetch(`https://graph.facebook.com/v19.0/me/client_whatsapp_business_accounts?access_token=${longLivedToken}`)
        const directWabaData = await directWabaResponse.json()
        
        if (directWabaData.data && Array.isArray(directWabaData.data)) {
           for (const waba of directWabaData.data) {
             const phoneResponse = await fetch(`https://graph.facebook.com/v19.0/${waba.id}/phone_numbers?access_token=${longLivedToken}`)
             const phoneData = await phoneResponse.json()
             
             if (phoneData.data && Array.isArray(phoneData.data)) {
               for (const phone of phoneData.data) {
                 flattenedNumbers.push({
                   phoneNumberId: phone.id,
                   displayPhoneNumber: phone.display_phone_number,
                   verifiedName: phone.verified_name,
                   wabaId: waba.id
                 })
               }
             }
           }
        }
      } catch (e) {
        console.error('Direct WABA fetch failed, likely no permission', e)
      }
    }

    // Return the token and the crawled phone numbers
    return NextResponse.json({
      access_token: longLivedToken,
      expires_in: exchangeData.expires_in,
      phone_numbers: flattenedNumbers
    })
  } catch (error) {
    console.error('Error in WhatsApp OAuth POST:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
