'use client'

import { Instagram, Linkedin, Facebook, Send, MessageCircle, UtensilsCrossed } from 'lucide-react'

// Social media URLs — admin's social handles.
// Update these constants to point to the actual accounts.
const SOCIAL_LINKS = {
  instagram: 'https://instagram.com/editechnology',
  linkedin: 'https://linkedin.com/company/editechnology',
  facebook: 'https://facebook.com/editechnology',
  telegram: 'https://t.me/editechnology',
  whatsapp: 'https://wa.me/10000000000', // include country code, no +
}

interface AppFooterProps {
  variant?: 'full' | 'compact'
  className?: string
}

/**
 * Shared footer with "Powered by ED ITechnology" + social media icons.
 * Used on the login page, admin dashboard, and member dashboard.
 */
export function AppFooter({ variant = 'full', className = '' }: AppFooterProps) {
  if (variant === 'compact') {
    return (
      <footer className={`text-center text-xs text-muted-foreground py-3 ${className}`}>
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <span>Powered by</span>
          <span className="font-semibold text-foreground">ED ITechnology</span>
          <span className="text-muted-foreground/40">·</span>
          <span>© {new Date().getFullYear()}</span>
        </div>
      </footer>
    )
  }

  return (
    <footer className={`mt-auto border-t border-border/60 bg-card/60 ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Brand + copyright */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="p-1 rounded-md bg-gradient-to-br from-amber-500 to-orange-500">
              <UtensilsCrossed className="w-3 h-3 text-white" />
            </div>
            <span>
              © {new Date().getFullYear()} Lunch Schedule For Viditure Teams · Powered by{' '}
              <span className="font-semibold text-foreground">ED ITechnology</span>
            </span>
          </div>

          {/* Social media icons */}
          <div className="flex items-center gap-1">
            <SocialIcon
              href={SOCIAL_LINKS.instagram}
              label="Instagram"
              icon={<Instagram className="w-3.5 h-3.5" />}
              hoverClass="hover:bg-gradient-to-br hover:from-fuchsia-500 hover:via-rose-500 hover:to-amber-500 hover:text-white hover:border-transparent"
            />
            <SocialIcon
              href={SOCIAL_LINKS.linkedin}
              label="LinkedIn"
              icon={<Linkedin className="w-3.5 h-3.5" />}
              hoverClass="hover:bg-[#0a66c2] hover:text-white hover:border-transparent"
            />
            <SocialIcon
              href={SOCIAL_LINKS.facebook}
              label="Facebook"
              icon={<Facebook className="w-3.5 h-3.5" />}
              hoverClass="hover:bg-[#1877f2] hover:text-white hover:border-transparent"
            />
            <SocialIcon
              href={SOCIAL_LINKS.telegram}
              label="Telegram"
              icon={<Send className="w-3.5 h-3.5" />}
              hoverClass="hover:bg-[#0088cc] hover:text-white hover:border-transparent"
            />
            <SocialIcon
              href={SOCIAL_LINKS.whatsapp}
              label="WhatsApp"
              icon={<MessageCircle className="w-3.5 h-3.5" />}
              hoverClass="hover:bg-[#25d366] hover:text-white hover:border-transparent"
            />
          </div>
        </div>
      </div>
    </footer>
  )
}

function SocialIcon({
  href,
  label,
  icon,
  hoverClass,
}: {
  href: string
  label: string
  icon: React.ReactNode
  hoverClass: string
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center w-8 h-8 rounded-full border border-border/60 text-muted-foreground transition-all ${hoverClass}`}
    >
      {icon}
    </a>
  )
}
