"use client";

import {
  splitTypographyProps,
  usePageTypography,
  type PageTypographyProps,
} from "./pageTypography";
import { LandingPageFrame, type LandingPageProps } from "./LandingPageFrame";
import { ROSTER_IQ_TYPOGRAPHY } from "./rosterIqRecipe";

export function RosterIqLandingPage(
  props: LandingPageProps & PageTypographyProps
) {
  const [type, frame] = splitTypographyProps(props);
  const customization = usePageTypography(ROSTER_IQ_TYPOGRAPHY, type);

  return (
    <LandingPageFrame
      {...frame}
      customization={customization}
      title="ROSTER-IQ — Rule-driven Operations Scheduling & Team Eligibility Resolver"
      sourceUrl="/landing-pages/roster-iq.html"
    />
  );
}
