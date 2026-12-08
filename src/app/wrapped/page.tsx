import { getWrappedDataset } from "@/app/actions/wrapped";
import { WrappedClient } from "@/components/wrapped/WrappedClient";

export const revalidate = 0;

export default async function WrappedPage() {
  const dataset = await getWrappedDataset();

  return (
    <WrappedClient
      allWorks={dataset.allWorks}
      diaryDates={dataset.diaryDates}
      availableYears={dataset.availableYears}
      defaultYear={dataset.defaultYear}
      defaultMonth={dataset.defaultMonth}
    />
  );
}
