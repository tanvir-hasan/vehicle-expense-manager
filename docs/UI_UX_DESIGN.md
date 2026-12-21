# UI/UX and component plan

## Reference analysis

The uploaded screenshot establishes a dark left sidebar, pale canvas, four spending summaries, a wide overview chart and compact vehicle/recent-expense cards. Keep that hierarchy and recognizable navigation. Refine the oversized icons, bright card fills, dense simultaneous widgets and prominent greeting. A browser app has no custom Windows title bar initially. Vehicle imagery is optional content within cards/details, never a decorative background.

## Tokens and layout

| Token | Initial value |
|---|---|
| Canvas / card | #F4F6FA / #FFFFFF |
| Sidebar | #172B46 |
| Accent / secondary | #477FCE / #7AA6D8 |
| Primary / secondary text | #25344D / #7A879A |
| Border | #E7ECF3 |
| Success / warning / danger | #4CAF91 / #E5AC61 / #D97777 |
| Spacing | 4, 8, 12, 16, 24, 32, 48 px |
| Radius | 8 px controls; 12 px cards |
| Type | Segoe UI/system; 14–16 px body, 24–28 px page title, 24 px metrics |

Palette suggestions are starting tokens: secondary text and action foregrounds must be darkened where needed to meet WCAG AA. Use semantic tokens for hover, focus, disabled and dark surfaces; no hardcoded light colors inside reusable components. Dark theme uses dark slate canvas/cards, muted borders and tested text contrast. Status has icon/text as well as color. Neutral comparisons distinguish rising spending from a beneficial outcome.

Expanded sidebar approximately 232 px, collapsed 72 px; 24–32 px main padding; 16–24 px grid gaps. Center wide content at about 1600 px while tables may use available width. At 1366×768 show four compact metrics, primary chart, and a short reminders/recent list; allow normal vertical scroll for secondary sections. Avoid shrinking all content to force every widget above the fold. At medium widths use two metric columns; narrow screens use a navigation drawer and stacked cards. Tables may scroll inside their own labeled region.

## Dashboard wireframe

```text
Sidebar | Dashboard                  Vehicle filter   Date range   Add Expense
        | Total       Fuel           Maintenance      Other
        | Expense overview (2/3)     | Upcoming maintenance (1/3)
        | Recent expenses (2/3)      | My vehicles (1/3)
        | Distribution / secondary shortcuts below
```

Chart granularity Monthly/Quarterly/Yearly controls buckets; date range controls scope. Vehicle summaries show type, registration, dated odometer and scoped spend. Expand/view-all routes carry filters forward. Quick actions prioritize Add Expense and Add Vehicle; fuel/service entry remains accessible without five large colored tiles. Empty state replaces charts with short onboarding and Add Your First Vehicle; no fake trends.

## Component ownership

| Area | Components and responsibility |
|---|---|
| layout/navigation | AppShell, Sidebar, SidebarItem, MobileNavigation, PageHeader, ThemeProvider. Shell reads settings/version; client navigation handles collapse. |
| shared | MoneyText, UnitValue, DateRangeFilter, VehicleFilter, EmptyState, ErrorState, ConfirmDialog, AttachmentPicker, FormField, DataTable, Pagination. |
| dashboard | SummaryCard, ExpenseOverviewChart, RecentExpenses, VehicleSummary, UpcomingMaintenance, ExpenseDistribution. Server supplies pre-aggregated DTOs. |
| vehicles | VehicleForm, VehicleCard, VehicleDetailHeader, VehicleTabs, OdometerField. |
| expenses/fuel | ExpenseFormFields, ExpenseDetails, ExpenseFilters, FuelFormFields, FuelHistoryTable, EfficiencySummary. Compose specialized form fields over shared ledger fields. |
| maintenance | MaintenanceFormFields, ReminderForm, ReminderStatus, MaintenanceTimeline. |
| reports | ReportFilters, ComparisonTable, ReportChart, CoverageNotice, ExportMenu, PrintReport. |
| ui | Only used shadcn primitives: Button, Card, Input, Label, Select, Dialog/AlertDialog, DropdownMenu, Table, Tabs, Tooltip, Sheet and date controls as required. |

Client boundaries stay near interactivity; do not mark an entire route client-side to render a chart. Keep form-specific state local. URL owns report/history filters; persisted settings own global preferences.

## Form and interaction rules

Use labeled sections with one main save action and clear cancel. Required fields marked consistently; errors adjacent to fields with an error summary for failed submission. Monetary and decimal inputs use decimal strings, not native floating arithmetic. Preserve unsaved input on recoverable failure; disable pending submit and expose progress to assistive technology. Confirm destructive actions with affected record/amount, default focus on cancel, and correct focus restoration.

Keyboard-operable navigation, 40–44 px comfortable controls, visible focus, accessible dialogs and reduced motion. Chart tooltips are supplementary; provide tabular summaries and empty-data descriptions. Show skeletons for loading, a retry for query failure and meaningful no-results states distinct from empty database. Print hides navigation/actions and repeats report title, scope, units and coverage.
