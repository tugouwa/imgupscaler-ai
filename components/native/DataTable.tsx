// The site's one table look (the pricing comparison, the cookie table): real
// tables keep their lines, everything else on the site separates with space.
import { RichInline } from "./Rich";
import type { PageTable } from "@/lib/content";

export function DataTable({
  table,
  featuredColumn,
  checked,
}: {
  table: PageTable;
  /** 0-based column index of the recommended plan, tinted. */
  featuredColumn?: number;
  /** The checked-date note beside the table, built by the page with <time>. */
  checked?: React.ReactNode;
}) {
  return (
    <div className="ss-table-wrap">
      <table className="ss-table">
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>
            {table.columns.map((column, i) => (
              <th key={column} scope="col" className={i === featuredColumn ? "is-featured" : undefined}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={r}>
              {row.cells.map((cell, c) =>
                c === 0 ? (
                  <th key={c} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={c} className={c === featuredColumn ? "is-featured" : undefined}>
                    <RichInline text={cell} />
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {checked ? <p className="ss-table-note">{checked}</p> : null}
    </div>
  );
}
