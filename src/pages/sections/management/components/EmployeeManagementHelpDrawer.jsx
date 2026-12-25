import {
  Box,
  Button,
  Divider,
  Drawer,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Stack,
  Typography,
  useMediaQuery,
} from "@mui/material";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import GroupWorkOutlinedIcon from "@mui/icons-material/GroupWorkOutlined";
import SecurityOutlinedIcon from "@mui/icons-material/SecurityOutlined";
import TutorialHelpCard from "../../../../components/tutorials/TutorialHelpCard";
import { EMPLOYEE_ACCESS_TUTORIAL_GROUP } from "../../../../tutorials/appTutorialCatalog";

const normalizeItems = (items) => (Array.isArray(items) ? items : []);

const COPY = {
  title: "Employee Access Guide",
  subtitle: "Use Employee Management or Roles & Permissions to review the same role and individual grants. An unchecked box can still show inherited access.",
  sections: {
    quickSummary: {
      title: "Quick summary",
      items: [
        "Managers have role-based access to payroll, scheduling, settings and the service catalog.",
        "Employees are limited by the toggles you enable below.",
        "Full HR, Supervisor, and Payroll access are intentionally separate so companies can split HR policy, operational approval, and accounting work.",
      ],
    },
    roles: {
      title: "Role basics",
      items: [
        "Employee: core staff tools (schedule, bookings, time clock).",
        "Manager: team administration, permissions, scheduling, payroll, finance, clients and team payments. Primary ownership and individual booking actions have separate rules.",
      ],
    },
    toggles: {
      title: "Access toggles",
      items: [
        "HR records and leave administration: full HR tools, employee/profile edits, Leave Settings, leave balance adjustments, Leave Reports, and accrual preview/posting. It does not grant payroll runs or carryover apply.",
        "Cancel own bookings and Mark own bookings as no-show apply only to assigned appointments. They do not grant general booking editing.",
        "View clients covers client details and analytics on supported pages. Export and marketing remain manager-only.",
        "Limited HR access: HR tabs and read-only candidate profiles only. No employee profile edits, leave admin, reports, balances, accruals, or carryover.",
        "Team scheduling and team payments: Manage schedules, time records, dispatch and leave decisions. View team bookings, client details and invoices, collect and correct team payments, send invoices and request payment from any client. Leave settings, reports and balance corrections are separate.",
        "Collect payments for own bookings: Lets staff collect for their own bookings and create payment links and email eligible invoices across the business.",
        "Payroll and business finances: payroll runs, tax forms, ROE, T4/W-2, payroll invoices, and the full Business Finance workspace. It also includes Leave Reports, leave balance corrections, accrual posting, and carryover apply. It does not grant Leave Settings or leave approval.",
      ],
    },
    availability: {
      title: "Availability & slots",
      items: [
        "Workspace settings separately control creating, editing and closing personal availability. HR access is independent.",
        "Managers and supervisors can manage team availability. Only managers may change manager-created slots. Booked slots are protected.",
      ],
    },
    examples: {
      title: "Common setups",
      items: [
        "HR coordinator: Employee + HR records and leave administration.",
        "Team lead or front desk lead: Employee + Team scheduling and team payments.",
        "Payroll admin / finance admin: Employee + Payroll and business finances.",
        "HR/payroll hybrid: Employee + HR records and leave administration + Payroll and business finances.",
      ],
    },
  },
  actions: {
    close: "Close guide",
  },
};

const Section = ({ title, icon, items }) => (
  <Box sx={{ mb: 3 }}>
    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
      {icon}
      <Typography variant="subtitle1" fontWeight={600}>
        {title}
      </Typography>
    </Stack>
    <List dense sx={{ pt: 0 }}>
      {normalizeItems(items).map((item, index) => (
        <ListItem key={`${title}-${index}`} alignItems="flex-start" sx={{ py: 0.4 }}>
          <ListItemIcon sx={{ minWidth: 28, mt: 0.4 }}>
            <TaskAltIcon fontSize="small" color="primary" />
          </ListItemIcon>
          <ListItemText
            primary={item}
            primaryTypographyProps={{ variant: "body2", color: "text.secondary" }}
          />
        </ListItem>
      ))}
    </List>
  </Box>
);

export default function EmployeeManagementHelpDrawer({ open, onClose, anchor, width }) {
  const isSmall = useMediaQuery("(max-width:900px)");
  const drawerAnchor = anchor || (isSmall ? "bottom" : "right");
  const drawerWidth = width ?? (isSmall ? "100%" : 420);

  return (
    <Drawer
      anchor={drawerAnchor}
      open={open}
      onClose={onClose}
      ModalProps={{ keepMounted: true }}
      sx={{
        zIndex: (theme) => theme.zIndex.modal + 2000,
        "& .MuiDrawer-paper": { zIndex: "inherit" },
      }}
      PaperProps={{
        sx: {
          width: drawerWidth,
          maxWidth: "100vw",
          p: 0,
          zIndex: "inherit",
        },
      }}
    >
      <Box sx={{ p: 3 }}>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
          <HelpOutlineIcon />
          <Typography variant="h5">{COPY.title}</Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {COPY.subtitle}
        </Typography>

        <TutorialHelpCard
          tutorialGroup={EMPLOYEE_ACCESS_TUTORIAL_GROUP}
          title="Quick tutorial"
          body="Watch the employee-access walkthrough while you decide which toggles to enable for each team member."
          watchLabel="Watch tutorial"
          moreLabel="More walkthroughs"
          youtubeLabel="Watch on YouTube"
          closeLabel={COPY.actions.close}
          compact
        />

        <Divider sx={{ my: 2 }} />

        <Section
          title={COPY.sections.quickSummary.title}
          icon={<PeopleOutlineIcon color="primary" />}
          items={COPY.sections.quickSummary.items}
        />
        <Section
          title={COPY.sections.roles.title}
          icon={<ManageAccountsIcon color="primary" />}
          items={COPY.sections.roles.items}
        />
        <Section
          title={COPY.sections.toggles.title}
          icon={<SecurityOutlinedIcon color="primary" />}
          items={COPY.sections.toggles.items}
        />
        <Section
          title={COPY.sections.availability.title}
          icon={<GroupWorkOutlinedIcon color="primary" />}
          items={COPY.sections.availability.items}
        />
        <Section
          title={COPY.sections.examples.title}
          icon={<PeopleOutlineIcon color="primary" />}
          items={COPY.sections.examples.items}
        />

        <Divider sx={{ my: 2 }} />
        <Stack direction="row" justifyContent="flex-end">
          <Button variant="outlined" onClick={onClose}>
            {COPY.actions.close}
          </Button>
        </Stack>
      </Box>
    </Drawer>
  );
}
