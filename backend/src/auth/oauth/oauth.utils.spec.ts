import { describe, expect, it } from 'vitest';
import { isAllowedMobileRedirectUri } from './oauth.utils.js';

describe('isAllowedMobileRedirectUri', () => {
    const nativeScheme = 'musicroom://auth/callback';

    it('allows the configured native deep link in both dev and prod', () => {
        expect(isAllowedMobileRedirectUri(nativeScheme, nativeScheme, true)).toBe(true);
        expect(isAllowedMobileRedirectUri(nativeScheme, nativeScheme, false)).toBe(true);
    });

    it('allows Expo Go exp/exps auth callback URLs only when allowExpoGo is true', () => {
        const tunnelUrl = 'exps://c-winspear22-8umrzu-my7gtfac1ad5j60x.on.expo.app/--/auth/callback';
        const lanUrl = 'exp://192.168.1.42:8081/--/auth/callback';
        expect(isAllowedMobileRedirectUri(tunnelUrl, nativeScheme, true)).toBe(true);
        expect(isAllowedMobileRedirectUri(lanUrl, nativeScheme, true)).toBe(true);
        expect(isAllowedMobileRedirectUri(tunnelUrl, nativeScheme, false)).toBe(false);
    });

    it('rejects open redirects, web URLs, query params, fragments, and unexpected paths', () => {
        expect(isAllowedMobileRedirectUri('https://evil.com/auth/callback', nativeScheme, true)).toBe(false);
        expect(isAllowedMobileRedirectUri('javascript:alert(1)', nativeScheme, true)).toBe(false);
        expect(isAllowedMobileRedirectUri('exp://evil.com/--/other', nativeScheme, true)).toBe(false);
        expect(isAllowedMobileRedirectUri('exp://evil.com/--/auth/callback?x=1', nativeScheme, true)).toBe(false);
        expect(isAllowedMobileRedirectUri('exp://evil.com/--/auth/callback#frag', nativeScheme, true)).toBe(false);
        expect(isAllowedMobileRedirectUri('exp://user:pass@evil.com/--/auth/callback', nativeScheme, true)).toBe(false);
        expect(isAllowedMobileRedirectUri('', nativeScheme, true)).toBe(false);
    });
});
