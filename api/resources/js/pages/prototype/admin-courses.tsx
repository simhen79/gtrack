/**
 * PROTOTYPE ONLY (#64): Admin › Courses in three variants, switchable with `?variant=A|B|C` on
 * /prototype/admin/courses, each the admin side of the same variant on /rounds/create. Courses
 * live in memory (prototype/courses/model.ts). Lives on the prototype/64-courses branch, never main.
 */
import type { CourseData } from '@gtrack/types';
import { Head } from '@inertiajs/react';
import { AdminTabs } from '../../components/admin-tabs';
import { PrototypeSwitcher, useVariant } from '../../components/prototype-switcher';
import type { ShellProps } from '../../layouts/app-shell';
import { AdminA } from '../../prototype/courses/admin-a';
import { AdminB } from '../../prototype/courses/admin-b';
import { AdminC } from '../../prototype/courses/admin-c';
import { AdminD } from '../../prototype/courses/admin-d';
import { PrototypeJump } from '../../prototype/courses/jump';
import { useCourses } from '../../prototype/courses/model';
import { VARIANTS } from '../../prototype/courses/round-fields';

export default function AdminCoursesPrototype({ courses }: { courses: CourseData[] }) {
    const variant = useVariant(VARIANTS.map((v) => v.key));
    const model = useCourses(variant, courses);

    return (
        <div className="flex flex-col gap-4">
            <Head title="Courses (prototype)" />
            <AdminTabs />
            {variant === 'A' && <AdminA model={model} />}
            {variant === 'B' && <AdminB model={model} />}
            {variant === 'C' && <AdminC model={model} />}
            {variant === 'D' && <AdminD model={model} />}
            <PrototypeJump to="/rounds/create" label="Enter a Round" />
            <PrototypeSwitcher variants={[...VARIANTS]} current={variant} state={{ courses: model.courses, spellings: model.spellings }} />
        </div>
    );
}

AdminCoursesPrototype.layout = { title: 'Courses' } satisfies ShellProps;
