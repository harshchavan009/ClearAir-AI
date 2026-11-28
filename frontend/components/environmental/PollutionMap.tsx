"use client";

import React from "react";
import { PollutionMap3D } from "@/components/environmental/PollutionMap3D";
import type { MonitoringStationItem } from "@/lib/types";

export function PollutionMap(props: {
  latitude: number;
  longitude: number;
  locationLabel: string;
  stations: MonitoringStationItem[];
}) {
  return <PollutionMap3D {...props} />;
}
