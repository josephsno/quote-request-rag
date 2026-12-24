import { Link } from "react-router";

import { Band } from "@/components/layout/band";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/components/ui/icon-shapes";
import { useCategories } from "@/features/catalog/api/get-categories";
import { CategoryPhoto } from "@/features/catalog/components/category-photo";
import { useQuoteSession } from "@/features/quotes/stores/quote-session";

import styles from "./home.module.css";
import warehouse from "./warehouse.webp";

const STEPS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "mail",
    title: "Drop in the request",
    text: "Paste the message, or upload the email or PDF your customer sent.",
  },
  {
    icon: "search",
    title: "See the matches",
    text: "Each product they asked for gets its closest catalog products, with the page to check.",
  },
  {
    icon: "check",
    title: "Copy the reply",
    text: "Settle anything we weren't sure about, then copy a reply that's ready to send.",
  },
];

/** /: what the app does, and the ways in: a new quote, the one in progress, or the catalog. */
export function HomeRoute() {
  const { result } = useQuoteSession();
  const { data: categories = [] } = useCategories();

  return (
    <>
      <Band>
        <div className={styles.hero}>
          <div>
            <h1 className={styles.title}>
              Turn any quote request into the <em>right products</em>
            </h1>
            <p className={styles.lead}>
              Paste a customer&apos;s message or upload their file. Every product they asked for is
              matched to your catalog, and anything uncertain is left for you to decide.
            </p>
            <div className={styles.actions}>
              <ButtonLink to="/quotes/new" variant="primary" className={styles.big}>
                Start a quote <Icon name="arrowRight" />
              </ButtonLink>
              {result ? (
                <ButtonLink to="/quotes/result" className={styles.big}>
                  Back to your results
                </ButtonLink>
              ) : (
                <ButtonLink to="/catalog" className={styles.big}>
                  Browse the catalog
                </ButtonLink>
              )}
            </div>
          </div>
          <Picture />
        </div>
      </Band>

      <ol className={styles.steps} aria-label="How it works">
        {STEPS.map((step) => (
          <li key={step.title} className={styles.step}>
            <span className={styles.stepIcon}>
              <Icon name={step.icon} />
            </span>
            <h2>{step.title}</h2>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>

      {/* Extra ways in: when they can't be loaded, the page is complete without them. */}
      {categories.length > 0 && (
        <section className={styles.categories} aria-labelledby="home-categories">
          <h2 id="home-categories">Browse by category</h2>
          <ul>
            {categories.map(({ name, products }) => (
              <li key={name}>
                <Link to={`/catalog?category=${encodeURIComponent(name)}`}>
                  <div className={styles.photo}>
                    <CategoryPhoto category={name} />
                  </div>
                  <strong>{name}</strong>
                  <span>
                    {products} {products === 1 ? "product" : "products"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** A warehouse, with an example request and its match over it. Only decoration. */
function Picture() {
  return (
    <div className={styles.picture} aria-hidden="true">
      <img src={warehouse} alt="" width={668} height={900} />
      <div className={`${styles.note} ${styles.request}`} data-tone="light">
        <span className={styles.noteLabel}>
          <Icon name="mail" /> They ask for
        </span>
        2 x hand pallet truck 2500 kg, 800 mm
      </div>
      <div className={`${styles.note} ${styles.match}`} data-tone="light">
        <span className={styles.noteLabel}>
          <Icon name="check" /> You offer
        </span>
        <strong>Short Fork Hand Pallet Truck</strong>
        <span className={styles.noteMeta}>
          <Badge tone="matched">All sizes match</Badge> catalog.pdf · page 1
        </span>
      </div>
    </div>
  );
}
