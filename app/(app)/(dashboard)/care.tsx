import React from "react";
import { HubScreen } from "../../../components/HubScreen";

/**
 * The Care tab: doctors, documents, reports and insights, the same tiles as
 * the Care & Insights hub (the hub screen stays for Home's "More for you" row
 * and old links). It replaced Community in the tab bar; Community now lives
 * in Explore.
 */
export default function CareTab() {
  return <HubScreen placement="care_hub" title="Care" intro="Gynaecologists, reports and your insights" asTab />;
}
