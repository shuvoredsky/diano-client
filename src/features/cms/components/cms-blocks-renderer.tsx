import Image from 'next/image';
import Link from 'next/link';
import { sanitizeHtml } from '@/lib/validations/html-sanitizer';
import { isSafeUrl } from '@/lib/validations/link-safety';
import type { CmsBlock } from '../api/cms-api';

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

export function CmsBlocksRenderer({
  blocks,
  htmlContent,
}: {
  blocks?: CmsBlock[] | null;
  htmlContent?: string | null;
}) {
  if (blocks && blocks.length > 0) {
    return (
      <div className="space-y-6">
        {blocks.map((block, index) => {
          if (block.type === 'heading') {
            const Tag = block.level && block.level >= 2 && block.level <= 4 ? (`h${block.level}` as 'h2' | 'h3' | 'h4') : 'h2';
            return (
              <Tag key={index} className="font-display text-xl font-bold text-foreground">
                {block.text}
              </Tag>
            );
          }

          if (block.type === 'richText') {
            return (
              <div
                key={index}
                className="prose prose-sm max-w-none text-foreground prose-a:text-forest dark:prose-invert dark:prose-a:text-primary"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(block.html) }}
              />
            );
          }

          if (block.type === 'list') {
            const ListTag = block.ordered ? 'ol' : 'ul';
            return (
              <ListTag
                key={index}
                className={
                  block.ordered
                    ? 'list-decimal space-y-1.5 pl-5 text-sm text-foreground'
                    : 'list-disc space-y-1.5 pl-5 text-sm text-foreground'
                }
              >
                {block.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ListTag>
            );
          }

          if (block.type === 'faq') {
            return (
              <div key={index} className="divide-y divide-border rounded-2xl border border-border bg-card">
                {block.items.map((faq, i) => (
                  <details key={i} className="group p-4">
                    <summary className="cursor-pointer font-semibold text-foreground">
                      {faq.question}
                    </summary>
                    <p className="mt-2 text-sm text-muted-foreground">{faq.answer}</p>
                  </details>
                ))}
              </div>
            );
          }

          if (block.type === 'image' && isSafeUrl(block.url)) {
            return (
              <figure key={index} className="space-y-2">
                <Image
                  src={block.url}
                  alt={block.altText ?? ''}
                  width={960}
                  height={540}
                  unoptimized
                  className="max-h-96 w-full rounded-2xl border border-border object-cover"
                />
                {block.caption ? (
                  <figcaption className="text-xs text-muted-foreground">{block.caption}</figcaption>
                ) : null}
              </figure>
            );
          }

          if (block.type === 'cta') {
            const href = block.buttonUrl && isSafeUrl(block.buttonUrl) ? block.buttonUrl : null;
            return (
              <div
                key={index}
                className="rounded-2xl border border-border bg-mint/50 p-6 dark:bg-card"
              >
                <h3 className="font-display text-lg font-bold text-foreground">{block.title}</h3>
                {block.subtitle ? (
                  <p className="mt-1 text-sm text-muted-foreground">{block.subtitle}</p>
                ) : null}
                {href ? (
                  isExternalUrl(href) ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
                    >
                      {block.buttonText}
                    </a>
                  ) : (
                    <Link
                      href={href}
                      className="mt-4 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
                    >
                      {block.buttonText}
                    </Link>
                  )
                ) : null}
              </div>
            );
          }

          return null;
        })}
      </div>
    );
  }

  if (htmlContent && htmlContent.trim().length > 0) {
    return (
      <div
        className="prose prose-sm max-w-none text-foreground prose-a:text-forest dark:prose-invert dark:prose-a:text-primary"
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(htmlContent) }}
      />
    );
  }

  return null;
}
