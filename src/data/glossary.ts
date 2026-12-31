export interface GlossaryEntry {
  term: string
  definition: string
}

export const GLOSSARY: GlossaryEntry[] = [
  { term: 'TMA', definition: 'Target Motion Analysis. Estimating a contact’s range, course and speed from a history of bearings, usually after own-ship manoeuvres.' },
  { term: 'Bearings-only tracking', definition: 'Passive sonar gives direction, not range. A single straight course cannot uniquely fix a constant-velocity target.' },
  { term: 'Ekelund ranging', definition: 'A two-leg method: change own course or speed, compare bearing rates, and estimate range from the geometry of the manoeuvre.' },
  { term: 'Leg', definition: 'A period of steady own-ship course and speed used to collect bearings for TMA.' },
  { term: 'Dot stack', definition: 'A plot of bearing residuals (measured minus predicted). A good solution keeps the dots near zero without a trend.' },
  { term: 'Residual', definition: 'The difference between the measured bearing and the bearing predicted by the current solution.' },
  { term: 'Lead angle', definition: 'The angle ahead of the present target bearing at which a weapon must be aimed to intercept a moving target.' },
  { term: 'Run-to-enable', definition: 'Distance a torpedo travels before its seeker is allowed to search, reducing the chance of acquiring the firing ship.' },
  { term: 'Wire guidance', definition: 'A thin wire lets the firing submarine steer the torpedo and receive seeker cues until the wire breaks or is cut.' },
  { term: 'Snapshot', definition: 'A rapid shot on a close, poorly refined contact, typically when under attack. High miss risk.' },
  { term: 'Layer depth', definition: 'The depth of the sonic layer. Sound can be trapped above it or bent away below it, creating ducts and shadow zones.' },
  { term: 'Convergence zone', definition: 'A ring, often around 30 nautical miles in deep water, where refracted sound returns to the surface or near-surface.' },
  { term: 'Shadow zone', definition: 'A region between the direct-path limit and the first convergence zone where a contact may be undetectable.' },
  { term: 'Self-noise', definition: 'Own-ship machinery, flow and propeller noise that raises the sonar noise floor, especially at higher speed.' },
  { term: 'Cavitation', definition: 'Bubble collapse on the propeller at higher speed or shallower depth, greatly increasing radiated noise.' },
  { term: 'LOFAR', definition: 'Low Frequency Analysis and Recording. A narrowband display of tonal lines such as blade rate and machinery.' },
  { term: 'Broadband waterfall', definition: 'A bearing-time display of total noise energy. Contacts appear as traces that drift as bearing changes.' },
  { term: 'Sierra / Master', definition: 'S1, S2… for held sonar contacts; M1, M2… once promoted to fire-control master tracks.' },
  { term: 'Equalise', definition: 'Bring tube pressure to sea pressure before opening the outer door.' },
  { term: 'EAM', definition: 'Emergency Action Message. Command traffic received over the communications fit.' },
  { term: 'ROE', definition: 'Rules of Engagement. Weapons hold, tight, or free.' },
  { term: 'Periscope depth', definition: 'A shallow depth at which masts can be raised for visual, radar, ESM or communications, at greater detection risk.' },
  { term: 'Emergency blow', definition: 'High-pressure air to ballast tanks to drive the boat to the surface. Noisy and tactically exposing.' },
  { term: 'Bathymetry', definition: 'Seabed depth. Affects grounding, minefields, and how sound propagates in shallow water.' },
  { term: 'Sonobuoy', definition: 'A small expendable sonar dropped by aircraft. May be passive or active.' },
  { term: 'Dipping sonar', definition: 'A helicopter lowers a transducer while hovering, pinging or listening below the layer.' },
]
