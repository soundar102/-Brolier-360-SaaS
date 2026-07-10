'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

// Define FB types
declare global {
  interface Window {
    FB: any;
    fbAsyncInit: () => void;
  }
}

interface FacebookLoginButtonProps {
  onTokenReceived: (shortLivedToken: string) => void;
  disabled?: boolean;
}

export function FacebookLoginButton({ onTokenReceived, disabled = false }: FacebookLoginButtonProps) {
  const [isSdkLoaded, setIsSdkLoaded] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    // If already loaded
    if (document.getElementById('facebook-jssdk')) {
      setIsSdkLoaded(true);
      return;
    }

    const appId = process.env.NEXT_PUBLIC_META_APP_ID;
    if (!appId) {
      console.error('Missing NEXT_PUBLIC_META_APP_ID');
      return;
    }

    window.fbAsyncInit = function () {
      window.FB.init({
        appId: appId,
        cookie: true,
        xfbml: true,
        version: 'v19.0',
      });
      setIsSdkLoaded(true);
    };

    const script = document.createElement('script');
    script.id = 'facebook-jssdk';
    script.src = 'https://connect.facebook.net/en_US/sdk.js';
    script.async = true;
    script.defer = true;
    document.body.appendChild(script);

    return () => {
      // Cleanup if component unmounts before loading
    };
  }, []);

  const handleLogin = () => {
    if (!window.FB) {
      toast.error('Facebook SDK not loaded yet. Please wait a moment.');
      return;
    }

    setIsLoggingIn(true);

    window.FB.login(
      function (response: any) {
        if (response.authResponse) {
          const { code } = response.authResponse;
          onTokenReceived(code);
        } else {
          setIsLoggingIn(false);
          console.error('User cancelled login or did not fully authorize.');
        }
      },
      {
        config_id: process.env.NEXT_PUBLIC_META_CONFIG_ID || '', 
        response_type: 'code',
        override_default_response_type: true,
        scopes: 'whatsapp_business_management,whatsapp_business_messaging',
        extras: {
          feature: 'whatsapp_embedded_signup',
          version: 2,
          sessionInfoVersion: '3',
        },
      }
    );
  };

  return (
    <Button
      type="button"
      onClick={handleLogin}
      disabled={disabled || !isSdkLoaded || isLoggingIn}
      className="bg-[#1877F2] hover:bg-[#0c5cbf] text-white w-full sm:w-auto"
    >
      {isLoggingIn && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      Log in with Facebook
    </Button>
  );
}
