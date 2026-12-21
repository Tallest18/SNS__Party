import { Stars } from '@/components/feedback/stars';
import type { PublicTestimonial } from '@/types/api';

/** Guests' own words, chosen by the host, shown only with the guest's permission. */
export function Testimonials({ items }: { items: PublicTestimonial[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="said-heading" className="mx-auto w-full max-w-6xl px-4 py-10">
      <h2 id="said-heading" className="font-display text-4xl text-brand-white">
        What they <span className="text-brand-blue">said</span>
      </h2>
      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.id}>
            <figure className="flex h-full flex-col gap-3 rounded-2xl border border-brand-border bg-brand-surface p-5">
              <Stars rating={item.rating} />
              <blockquote className="flex-1 text-brand-white">“{item.comment}”</blockquote>
              <figcaption className="text-sm">
                {item.displayName} · {item.event.title}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
