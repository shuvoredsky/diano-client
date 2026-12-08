import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CategoryMegaMenu } from '@/components/layout/category-mega-menu';
import { StoreFooter } from '@/components/layout/store-footer';
import { AnnouncementBar } from '@/components/layout/announcement-bar';
import type { CategoryNode, PublicSiteConfig } from '@/lib/api/shell-data';

const DEEP_CATEGORIES: CategoryNode[] = [
  {
    id: 'c1',
    name: 'Men',
    slug: 'men',
    children: [
      {
        id: 'c2',
        name: 'Ethnic Wear',
        slug: 'ethnic-wear',
        children: [
          {
            id: 'c3',
            name: 'Panjabi',
            slug: 'panjabi',
            children: [
              {
                id: 'c4',
                name: 'Eid Silk Panjabi',
                slug: 'eid-silk-panjabi',
              },
            ],
          },
        ],
      },
    ],
  },
];

describe('Storefront Shell Layout Components', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('CategoryMegaMenu lazy-mounts panel, renders depth-4 recursion, and closes on Escape', () => {
    render(<CategoryMegaMenu categories={DEEP_CATEGORIES} />);

    // Panel must NOT be mounted before first interaction
    expect(screen.queryByTestId('mega-menu-panel')).not.toBeInTheDocument();

    const trigger = screen.getByTestId('mega-trigger-men');
    fireEvent.click(trigger);

    expect(screen.getByTestId('mega-menu-panel')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ethnic Wear' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Panjabi' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Eid Silk Panjabi' })).toHaveAttribute(
      'href',
      '/categories/men/ethnic-wear/panjabi/eid-silk-panjabi'
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('mega-menu-panel')).not.toBeInTheDocument();
  });

  it('StoreFooter rejects javascript: social URLs and renders valid social + CMS page links + payment badges', () => {
    const siteConfig: PublicSiteConfig = {
      storeName: 'DIANO',
      tagline: 'Bangladeshi lifestyle',
      socialLinks: {
        facebook: 'https://facebook.com/diano',
        instagram: 'javascript:alert(1)',
        youtube: 'data:text/html,<script>alert(1)</script>',
      },
      contact: {
        supportPhone: '+8801700000000',
        supportEmail: 'support@diano.com',
        address: 'Dhaka, Bangladesh',
        supportHours: '10am - 8pm',
      },
    };

    render(
      <StoreFooter
        siteConfig={siteConfig}
        pages={[
          { slug: 'privacy-policy', title: 'Privacy Policy', type: 'POLICY' },
          { slug: 'about-us', title: 'About Us', type: 'ABOUT' },
        ]}
      />
    );

    expect(screen.getByRole('link', { name: 'Facebook' })).toHaveAttribute(
      'href',
      'https://facebook.com/diano'
    );
    expect(screen.queryByRole('link', { name: 'Instagram' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'YouTube' })).not.toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute(
      'href',
      '/pages/privacy-policy'
    );
    expect(screen.getByRole('link', { name: 'About Us' })).toHaveAttribute(
      'href',
      '/pages/about-us'
    );
    expect(screen.getByText('Cash on Delivery (COD)')).toBeInTheDocument();
    expect(screen.getByText('SSLCOMMERZ')).toBeInTheDocument();
  });

  it('AnnouncementBar renders announcement, blocks unsafe linkUrl, and persists dismiss', () => {
    render(
      <AnnouncementBar
        announcements={[
          {
            id: 'ann-1',
            title: 'Eid Flash Sale Live',
            linkUrl: 'javascript:alert(1)',
            ctaText: 'Bad Link',
          },
        ]}
      />
    );

    expect(screen.getByTestId('announcement-bar')).toBeInTheDocument();
    expect(screen.getByText('Eid Flash Sale Live')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Bad Link' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('announcement-dismiss'));
    expect(screen.queryByTestId('announcement-bar')).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem('diano_dismissed_announcement_id')).toBe('ann-1');
  });
});
