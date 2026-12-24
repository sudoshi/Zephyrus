import React from 'react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Head } from '@inertiajs/react';
import { FolderOpen } from 'lucide-react';
import { formatDay } from './PDSA/cycleRecord';

const Library = ({ resources = [] }) => {
  const categories = [...new Set(resources.map((resource) => resource.category).filter(Boolean))].map((name) => ({
    name,
    count: resources.filter((resource) => resource.category === name).length,
  }));

  return (
    <DashboardLayout>
      <Head title="Improvement Library - ZephyrusOR" />
      <PageContentLayout
        title="Improvement Library"
        subtitle="Access improvement resources and templates"
      >
        {/* Categories */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          {categories.map((category) => (
              <div
                key={category.name}
                className="bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg p-4 shadow-sm transition-colors duration-300"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-healthcare-primary/10 dark:bg-healthcare-primary-dark/10 rounded-lg">
                    <FolderOpen aria-hidden="true" className="h-6 w-6 text-healthcare-primary dark:text-healthcare-primary-dark" />
                  </div>
                  <h3 className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                    {category.name}
                  </h3>
                </div>
                <p className="text-sm tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                  {category.count} {category.count === 1 ? 'resource' : 'resources'}
                </p>
              </div>
          ))}
        </div>

        {/* Resources List */}
        <div className="bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg shadow-sm transition-colors duration-300">
          <div className="p-4 border-b border-healthcare-border dark:border-healthcare-border-dark">
            <h3 className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
              Recent Resources
            </h3>
          </div>
          <div className="divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
            {resources.map((resource, index) => (
              <div key={index} className="p-4 flex items-center justify-between">
                <div>
                  <h4 className="text-healthcare-text-primary dark:text-healthcare-text-primary-dark font-medium mb-1">
                    {resource.title}
                  </h4>
                  <p className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                    {resource.description}
                  </p>
                  <div className="flex gap-4 mt-2 text-sm">
                    <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      {resource.category}
                    </span>
                    <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      {resource.type}
                    </span>
                    <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      {resource.dateAdded ? `Added ${formatDay(resource.dateAdded.slice(0, 10))}` : 'Date added not recorded'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Empty State */}
        {resources.length === 0 && (
          <div className="text-center py-12">
            <h3 className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark mb-2">
              No Resources Recorded
            </h3>
            <p className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Recorded improvement resources will appear here.
            </p>
          </div>
        )}
      </PageContentLayout>
    </DashboardLayout>
  );
};

export default Library;
