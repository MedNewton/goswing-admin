import about from "./messages/about";
import auth from "./messages/auth";
import common from "./messages/common";
import eventPage from "./messages/eventPage";
import explore from "./messages/explore";
import getApp from "./messages/getApp";
import help from "./messages/help";
import home from "./messages/home";
import legal from "./messages/legal";
import onboarding from "./messages/onboarding";
import organizerPage from "./messages/organizerPage";
import partners from "./messages/partners";
import sales from "./messages/sales";
import site from "./messages/site";
import venuePage from "./messages/venuePage";
import ws from "./messages/ws";
import wsAnalytics from "./messages/wsAnalytics";
import wsBookings from "./messages/wsBookings";
import wsDoor from "./messages/wsDoor";
import wsEventForm from "./messages/wsEventForm";
import wsEvents from "./messages/wsEvents";
import wsFinance from "./messages/wsFinance";
import wsGuests from "./messages/wsGuests";
import wsHelp from "./messages/wsHelp";
import wsHome from "./messages/wsHome";
import wsMusic from "./messages/wsMusic";
import wsPage from "./messages/wsPage";
import wsPartners from "./messages/wsPartners";
import wsPending from "./messages/wsPending";
import wsReviews from "./messages/wsReviews";
import wsSettings from "./messages/wsSettings";
import wsTeam from "./messages/wsTeam";
import wsVenues from "./messages/wsVenues";
import wsVerification from "./messages/wsVerification";

/** Every message namespace. Add a namespace by creating messages/<name>.ts and listing it here. */
export const registry = {
  about,
  auth,
  common,
  eventPage,
  explore,
  getApp,
  help,
  home,
  legal,
  onboarding,
  organizerPage,
  partners,
  sales,
  site,
  venuePage,
  ws,
  wsAnalytics,
  wsBookings,
  wsDoor,
  wsEventForm,
  wsEvents,
  wsFinance,
  wsGuests,
  wsHelp,
  wsHome,
  wsMusic,
  wsPage,
  wsPartners,
  wsPending,
  wsReviews,
  wsSettings,
  wsTeam,
  wsVenues,
  wsVerification,
};

export type Registry = typeof registry;
export type Namespace = keyof Registry;
