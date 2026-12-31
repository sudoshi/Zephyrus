/**
 * Chart theme for the perioperative analysis pages.
 *
 * This used to hard-code white text for every theme, so axis labels and
 * legends disappeared on the light theme. It now returns the one app chart
 * theme for the active theme.
 */
import { nivoThemeFor } from '@/Components/ui/NivoThemeProvider';

export const getChartTheme = (isDarkMode = true) => nivoThemeFor(isDarkMode);

export default getChartTheme;
