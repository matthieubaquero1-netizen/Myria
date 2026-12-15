"use client";

export default function CandidateStatusSelect({
  options,
  defaultValue,
}: {
  options: Record<string, string>;
  defaultValue: string;
}) {
  return (
    <select
      name="status"
      defaultValue={defaultValue}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      className="rounded-lg border border-forest-100 px-2 py-1 text-xs"
    >
      {Object.entries(options).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}
