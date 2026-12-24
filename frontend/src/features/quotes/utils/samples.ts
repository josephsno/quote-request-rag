/** Made-up requests, so the app can be tried without a real customer email. */
export const SAMPLES = {
  workshop: {
    label: "Workshop order",
    text: `Hello,

Please quote the following for our new workshop:
2 x hand pallet truck 2500 kg, fork length 800 mm
1 x air compressor 100 l 230 V
5 x safety helmet white
12 x ergonomic office chairs

Needed by 15 January.
Thanks, buyer@example.com`,
  },
  vague: {
    label: "Vague wording",
    text: `Hi there,

We need something to move pallets around the warehouse, about two tonnes,
a few hard hats for visitors, and a compressor big enough for air tools.

Thanks, the stores team at Example Garage Ltd`,
  },
};

export type SampleName = keyof typeof SAMPLES;
