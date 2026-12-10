import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CmsBlocksRenderer } from '@/features/cms/components/cms-blocks-renderer';

describe('Section 2 — CMS Blocks Renderer & Sanitization', () => {
  it('strips <script>, onerror handlers, and javascript: links from CMS richText and CTA blocks', () => {
    const { container } = render(
      <CmsBlocksRenderer
        blocks={[
          { type: 'heading', level: 2, text: 'Shipping Policy' },
          {
            type: 'richText',
            html: '<p>Safe text</p><script>window.__xss=1</script><img src="x" onerror="alert(1)" /><a href="javascript:alert(1)">Bad link</a>',
          },
          {
            type: 'cta',
            title: 'Need help?',
            buttonText: 'Evil CTA',
            buttonUrl: 'javascript:alert(2)',
          },
          {
            type: 'cta',
            title: 'Visit partner',
            buttonText: 'Open Safe External',
            buttonUrl: 'https://diano.com/help',
          },
        ]}
      />
    );

    expect(screen.getByText('Shipping Policy')).toBeInTheDocument();
    expect(screen.getByText('Safe text')).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
    expect(container.innerHTML).not.toContain('onerror');
    expect(container.innerHTML).not.toContain('javascript:');
    expect(screen.queryByRole('link', { name: 'Evil CTA' })).toBeNull();

    const extLink = screen.getByRole('link', { name: 'Open Safe External' });
    expect(extLink).toHaveAttribute('target', '_blank');
    expect(extLink).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
