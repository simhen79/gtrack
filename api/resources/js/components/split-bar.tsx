import type { SessionCategoryData } from '@gtrack/types';
import { SG_CATEGORIES } from '@gtrack/design';
import { sgCategoryKey, type SgCategoryKey } from './sg-category';

/** Literal so Tailwind generates them. */
const BACKGROUND: Record<SgCategoryKey, string> = { ott: 'bg-cat-ott', app: 'bg-cat-app', shg: 'bg-cat-shg', put: 'bg-cat-put' };

/** A session's SG Category split as one bar, weakest first, each part with its code and minutes. */
export function SplitBar({ split }: { split: SessionCategoryData[] }) {
    const total = split.reduce((sum, part) => sum + part.minutes, 0);
    return (
        <div className="flex h-9 gap-1 overflow-hidden rounded-[10px]">
            {split.map(({ sg_category, minutes }) => {
                const key = sgCategoryKey(sg_category);
                const { code, name } = SG_CATEGORIES.find((category) => category.key === key)!;
                return (
                    <div
                        key={sg_category}
                        style={{ flexGrow: minutes / total }}
                        aria-label={`${name}, ${minutes} minutes`}
                        className={`flex min-w-0 items-center justify-between gap-2 rounded-[6px] px-2.5 text-[12px] font-extrabold text-cat-foreground ${BACKGROUND[key]}`}
                    >
                        <span>{code}</span>
                        <span className="tabular-nums">{minutes} min</span>
                    </div>
                );
            })}
        </div>
    );
}
