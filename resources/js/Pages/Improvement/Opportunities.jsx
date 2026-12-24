import React from 'react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Head, Link } from '@inertiajs/react';
import { NOT_RECORDED, pdsaDraftHref } from './PDSA/cycleRecord';

const Opportunities = ({ opportunities = [] }) => {
  return (
    <DashboardLayout>
      <Head title="Improvement Opportunities - ZephyrusOR" />
      <PageContentLayout
        title="Improvement Opportunities"
        subtitle="Review and prioritize improvement opportunities"
      >
        {/* Opportunities Grid */}
        <div className="grid grid-cols-1 gap-6">
          {opportunities.map((opportunity, index) => (
            <div
              key={index}
              className="bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg p-6 shadow-sm transition-colors duration-300"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark mb-2 transition-colors duration-300">
                    {opportunity.title}
                  </h3>
                  <p className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mb-4 transition-colors duration-300">
                    {opportunity.description}
                  </p>
                  <div className="flex gap-4 text-sm">
                    <div>
                      <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                        Department:
                      </span>{' '}
                      <span className="text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                        {opportunity.department || NOT_RECORDED}
                      </span>
                    </div>
                    <div>
                      <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                        Priority:
                      </span>{' '}
                      <span className="text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                        {opportunity.priority || NOT_RECORDED}
                      </span>
                    </div>
                    <div>
                      <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                        Status:
                      </span>{' '}
                      <span className="text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                        {opportunity.status || NOT_RECORDED}
                      </span>
                    </div>
                  </div>
                </div>
                <Link
                  href={pdsaDraftHref({ title: opportunity.title, rationale: opportunity.description, source: 'opportunity' })}
                  className="shrink-0 whitespace-nowrap text-sm text-healthcare-primary dark:text-healthcare-primary-dark hover:underline"
                >
                  Start a PDSA draft
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Empty State */}
        {opportunities.length === 0 && (
          <div className="text-center py-12">
            <h3 className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark mb-2">
              No Opportunities Recorded
            </h3>
            <p className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Recorded improvement opportunities will appear here.
            </p>
          </div>
        )}
      </PageContentLayout>
    </DashboardLayout>
  );
};

export default Opportunities;
