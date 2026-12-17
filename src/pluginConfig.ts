import type { ExternalPluginConfig } from '@windy/interfaces';

/* Air Maximus Flight Planner: the SimBrief flight plan sent by Flight Planner, shown on Windy
   with named fixes, planned altitudes and the weather layer at the aircraft level. */
const config: ExternalPluginConfig = {
    name: 'windy-plugin-fp-route',
    version: '1.0.0',
    icon: '✈️',
    title: 'Route FP',
    description: 'Flight Planner flight plan on Windy: named fixes, planned altitudes, weather at the aircraft level.',
    author: 'Air Maximus',
    repository: 'https://github.com/airmaximus/windy-plugin-fp-route',
    desktopUI: 'rhpane',
    mobileUI: 'small',
    routerPath: '/fp-route/:d?',
    private: false,
};

export default config;
