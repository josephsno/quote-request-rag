import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { SAMPLES, type SampleName } from "@/features/quotes/utils/samples";

import styles from "./quote-help.module.css";

/** The side panel on New quote: what happens to a request, and sample requests to try. */
export function QuoteHelp({
  onSample,
  disabled,
}: {
  onSample: (name: SampleName) => void;
  disabled?: boolean;
}) {
  return (
    <aside className={styles.aside}>
      <Card>
        <CardBody>
          <h2>How it works</h2>
          <ol className={styles.how}>
            <li>We pick out each product the customer asks for, with sizes and quantities.</li>
            <li>Each one is searched in the catalog, by exact words and by meaning.</li>
            <li>You get the top three products, with the catalog page each came from.</li>
            <li>
              <span>
                Anything we aren't sure about is marked <Badge tone="review">Needs review</Badge>{" "}
                for a person to check.
              </span>
            </li>
          </ol>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h2>Try a sample</h2>
          <p className={styles.lead}>Fill the form with a made-up request.</p>
          <div className={styles.samples}>
            {(Object.keys(SAMPLES) as SampleName[]).map((name) => (
              <Button key={name} size="sm" disabled={disabled} onClick={() => onSample(name)}>
                {SAMPLES[name].label}
              </Button>
            ))}
          </div>
        </CardBody>
      </Card>
    </aside>
  );
}
