import React from "react";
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
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import SecurityOutlinedIcon from "@mui/icons-material/SecurityOutlined";
import GroupWorkOutlinedIcon from "@mui/icons-material/GroupWorkOutlined";
import { Link as RouterLink } from "react-router-dom";

const Section = ({ title, icon, items }) => (
  <Box sx={{ mb: 3 }}>
    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
      {icon}
      <Typography variant="subtitle1" fontWeight={600}>
        {title}
      </Typography>
    </Stack>
    <List dense sx={{ pt: 0 }}>
      {items.map((item, index) => (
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

export default function AddMemberHelpDrawer({ open, onClose, anchor, width }) {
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
          <Typography variant="h5">Add Team Member Help</Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Fill in this form to create a staff account. Manage permissions in Employee Management or Roles & Permissions.
        </Typography>

        <Section
          title="Before you submit"
          icon={<ManageAccountsIcon color="primary" />}
          items={[
            "Use a work email the staff member can access.",
            "Choose Manager only if they need to manage permissions, clients, bookings, team payments, payroll, finance, HR and business settings.",
            "Timezone matters for availability and appointment times.",
          ]}
        />

        <Section
          title="Permissions after creation"
          icon={<SecurityOutlinedIcon color="primary" />}
          items={[
            "HR records and leave administration lets someone manage onboarding forms, candidate profiles, employee/profile edits, Leave Settings, leave balance adjustments, Leave Reports, and accrual posting.",
            "Team scheduling covers shifts, time records and leave decisions. Separate team checkout access allows reviewing client details and invoices, collecting and correcting payments, sending invoices and requesting payment from any client.",
            "Collect payments for own bookings: Lets staff collect for their own bookings and create payment links and email eligible invoices across the business.",
            "Payroll and business finances covers payroll/tax tools, the full Business Finance workspace, plus Leave Reports, leave balance corrections, accrual posting, and carryover apply.",
          ]}
        />

        <Section
          title="Availability & bookings"
          icon={<GroupWorkOutlinedIcon color="primary" />}
          items={[
            "Workspace settings separately control creating, editing and closing personal availability. HR access is independent.",
            "Managers and supervisors can manage team availability. Only managers may change manager-created slots. Booked slots are protected.",
          ]}
        />

        <Divider sx={{ my: 2 }} />
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", sm: "center" }}
        >
          <Button variant="outlined" onClick={onClose}>
            Close guide
          </Button>
          <Button
            variant="contained"
            component={RouterLink}
            to="/manager/employee-management"
          >
            Go to Employee Management
          </Button>
        </Stack>
      </Box>
    </Drawer>
  );
}
