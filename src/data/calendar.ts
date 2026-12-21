export interface BusyBlock {
  startDate: string;
  endDate: string;
  label: string;
}

export const busyBlocks: BusyBlock[] = [
  { startDate: "2027-07-10", endDate: "2027-07-18", label: "Family Summer Break" },
  { startDate: "2027-09-04", endDate: "2027-09-11", label: "Work Offsite" },
];
