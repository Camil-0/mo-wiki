# 🌐 DNS Configuration for Clerk Custom Domain

This document outlines the required DNS records for the custom domain `coinestate.com.co` to work with Clerk authentication.

## Required DNS Records (All CNAME)

You need **5 CNAME records** configured in your DNS provider (Hostinger) for Clerk to work properly:

### 1. Frontend API
| Type | Name | Value |
|------|------|-------|
| CNAME | `clerk` | `frontend-api.clerk.services` |

### 2. Account Portal
| Type | Name | Value |
|------|------|-------|
| CNAME | `accounts` | `accounts.clerk.services` |

### 3. Email
| Type | Name | Value |
|------|------|-------|
| CNAME | `clkmail` | `mail.jhsc9a604pfd.clerk.services` |

### 4. DKIM 1
| Type | Name | Value |
|------|------|-------|
| CNAME | `clk._domainkey` | `dkim1.jhsc9a604pfd.clerk.services` |

### 5. DKIM 2
| Type | Name | Value |
|------|------|-------|
| CNAME | `clk2._domainkey` | `dkim2.jhsc9a604pfd.clerk.services` |

## Resulting Subdomains

After configuration, these subdomains will be active:
- `https://clerk.coinestate.com.co` - Frontend API (used in `CLERK_ISSUER_URL`)
- `https://accounts.coinestate.com.co` - Account Portal (sign-in/sign-up pages)

## SSL Certificate

Once all 5 DNS records are verified in the [Clerk Dashboard](https://dashboard.clerk.com), Clerk will automatically issue and deploy SSL certificates via Cloudflare. This may take 15-60 minutes after verification.

## Troubleshooting

### SSL_ERROR_NO_CYPHER_OVERLAP / ERR_SSL_VERSION_OR_CIPHER_MISMATCH
This error occurs when:
1. Not all 5 DNS records are configured
2. DNS records have incorrect values (e.g., typos in the target URLs)
3. SSL certificate hasn't been issued yet (wait up to 1 hour after verification)

### Verification Steps
1. Go to [Clerk Dashboard > Configure > Domains](https://dashboard.clerk.com)
2. Click "Verify configuration"
3. Status should show "5/5 Verified"
4. Check "SSL certificates" section shows certificates are issued

---
*Last updated: 2026-01-18*
