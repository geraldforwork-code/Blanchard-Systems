using BandASystems.Api.Models;
using System.Security.Cryptography;
using BandTaskStatus = BandASystems.Api.Models.TaskStatus;

namespace BandASystems.Api.Data;

public static class DataSeeder
{
    public static void Seed(AppDbContext db)
    {
        bool needsRoles   = db.Roles.Count() < 5;
        bool needsUsers   = db.Users.Count() < 5;
        bool needsTasks   = db.Tasks.Count() < 10;
        bool needsDocs    = db.Documents.Count() < 10;
        bool needsBk      = db.BookkeepingEntries.Count() < 10;
        bool needsBinders = db.Binders.Count() < 10;
        bool needsClients = db.Clients.Count() < 10;
        bool needsWorkCodes = !db.WorkCodes.Any();

        if (!needsRoles && !needsUsers && !needsTasks && !needsDocs && !needsBk && !needsBinders && !needsClients && !needsWorkCodes)
            return;

        var rng = new Random(42);

        // Roles
        var roleData = new[]
        {
            ("Partner",              "Responsible for client relationships and signing off engagements."),
            ("Director",             "Oversees key service lines and business development."),
            ("Senior Manager",       "Manages engagement teams and reviews complex work."),
            ("Manager",              "Plans and supervises audit, tax, and advisory engagements."),
            ("Senior Accountant",    "Prepares and reviews financial statements and tax returns."),
            ("Accountant",           "Prepares financial statements, BAS, and tax returns."),
            ("Graduate Accountant",  "Entry-level; assists with data entry and basic reconciliations."),
            ("Tax Consultant",       "Specialist in income tax, GST, and FBT compliance."),
            ("Bookkeeper",           "Maintains client ledgers and processes payroll."),
            ("Payroll Officer",      "Manages staff and client payroll processing."),
            ("Practice Manager",     "Handles firm operations, HR, and workflow management."),
            ("Compliance Officer",   "Ensures regulatory and professional standards are met."),
            ("IT Support",           "Manages practice software and infrastructure."),
            ("Admin Assistant",      "Provides administrative support to the practice."),
            ("Receptionist",         "Front-of-house, client liaison, and scheduling."),
        };

        List<Role> roles;
        if (needsRoles)
        {
            roles = roleData.Select(r => new Role
            {
                Name        = r.Item1,
                Description = r.Item2,
                CreatedAt   = RandomPast(rng, 730),
            }).ToList();
            db.Roles.AddRange(roles);
            db.SaveChanges();
        }
        else { roles = db.Roles.ToList(); }

        // Users
        var firstNames = new[] { "James", "Sarah", "Michael", "Emily", "David", "Jessica", "Robert",
            "Ashley", "William", "Amanda", "Richard", "Melissa", "Thomas", "Stephanie",
            "Charles", "Nicole", "Daniel", "Heather", "Matthew", "Elizabeth",
            "Christopher", "Megan", "Andrew", "Lauren", "Joshua", "Rachel",
            "Kevin", "Samantha", "Brian", "Rebecca" };
        var lastNames = new[] { "Anderson", "Brown", "Clark", "Davis", "Evans", "Foster", "Garcia",
            "Harris", "Ingram", "Johnson", "Kim", "Lewis", "Mitchell", "Nelson",
            "OBrien", "Patel", "Quinn", "Roberts", "Singh", "Turner" };

        List<User> users;
        if (needsUsers)
        {
            var sharedSalt = RandomNumberGenerator.GetBytes(16);
            var sharedHash = Rfc2898DeriveBytes.Pbkdf2("Password1!", sharedSalt, 100000, HashAlgorithmName.SHA256, 32);
            var sharedPwd  = Convert.ToBase64String(sharedSalt) + ":" + Convert.ToBase64String(sharedHash);

            users = Enumerable.Range(1, 30).Select(i =>
            {
                var fn = firstNames[rng.Next(firstNames.Length)];
                var ln = lastNames[rng.Next(lastNames.Length)];
                return new User
                {
                    Username     = $"{fn.ToLower()}.{ln.ToLower()}{i}",
                    PasswordHash = sharedPwd,
                    SystemRole   = i == 1 ? "Admin" : "Member",
                    DisplayName  = $"{fn} {ln}",
                    Email        = $"{fn.ToLower()}.{ln.ToLower()}{i}@badocs.com.au",
                    RoleId       = roles[rng.Next(roles.Count)].Id,
                    CreatedAt    = RandomPast(rng, 365),
                };
            }).ToList();
            db.Users.AddRange(users);
            db.SaveChanges();
        }
        else { users = db.Users.ToList(); }

        var allUserIds       = users.Select(u => u.Id).ToList();
        var userDisplayNames = users.Select(u => u.DisplayName ?? u.Username).ToList();

        // Clients
        var clientNames = new[]
        {
            "Apex Building Group Pty Ltd", "Blue Horizon Trading Co.", "Crestwood Family Trust",
            "Delta Logistics Pty Ltd", "Evergreen Properties Trust", "Falcon Enterprises Pty Ltd",
            "Goldfield Mining Services", "Harbour View Holdings Pty Ltd", "Ironwood Constructions",
            "Jenkins Associates Pty Ltd", "Keystone Capital Group", "Lakeside Medical Centre",
            "Meridian Transport Solutions", "Northgate Retail Holdings", "Orchard Lane Restaurants",
            "Pacific Rim Imports Pty Ltd", "Quantum IT Solutions", "Riverside Aged Care",
            "Summit Engineering Group", "Thornton Family SMSF", "Unity Health Services",
            "Vanguard Property Developers", "Westfield Hospitality Group", "Xcelerate Technologies",
            "Yellowstone Agriculture Trust", "Zenith Manufacturing Pty Ltd", "Arcadia Consulting Group",
            "Bridgewater Financial Services", "Coastal Fisheries Co.", "Driftwood Cafe Bar",
            "Eagle Creek Mining Trust", "Fairmont Hotel Group", "Greenway Childcare Centres",
            "Highland Pastoral Holdings", "Inspire Digital Agency", "JKL Superannuation Fund",
            "Kaleidoscope Events Pty Ltd", "Lakeshore Medical Partners", "Midlands Construction Co.",
            "Newcastle Retail Consortium", "Oceanic Shipping Pty Ltd", "Pinnacle Accounting Solutions",
            "QRS Investments Pty Ltd", "Red Gum Timber Co.", "Silverstone Auto Group",
            "Taurus Agribusiness Trust", "Urban Brew Coffee Co.", "Vertex Engineering",
            "Waverly Property Group", "Yarradale Farms Pty Ltd",
        };
        var industries = new[] { "Construction", "Property", "Healthcare", "Retail", "Hospitality",
            "Agriculture", "Technology", "Manufacturing", "Transport", "Finance",
            "Mining", "Education", "Professional Services", "Aged Care", "Other" };
        var clientTypes    = Enum.GetValues<ClientType>();
        var clientStatuses = new[] { ClientStatus.Active, ClientStatus.Active, ClientStatus.Active,
            ClientStatus.Inactive, ClientStatus.Prospect };
        var cities    = new[] { "Sydney", "Melbourne", "Brisbane", "Perth", "Adelaide", "Canberra", "Hobart", "Darwin" };
        var streets   = new[] { "Main St", "High St", "King St", "Queen St", "Collins St", "Bridge Rd", "Church St", "Park Ave" };

        if (needsClients)
        {
            var allClientEntries = Enumerable.Range(0, 1000).Select(i =>
            {
                var name  = clientNames[rng.Next(clientNames.Length)];
                var words = name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                var code  = string.Concat(words.Take(2).Select(w => char.ToUpper(w[0]))) + $"{(i + 1):D4}";
                var fn    = firstNames[rng.Next(firstNames.Length)];
                var ln    = lastNames[rng.Next(lastNames.Length)];
                var slug  = words[0].ToLower().Replace(",","");
                return new Client
                {
                    Name          = name,
                    Code          = code,
                    Type          = clientTypes[rng.Next(clientTypes.Length)],
                    Status        = clientStatuses[rng.Next(clientStatuses.Length)],
                    ContactPerson = $"{fn} {ln}",
                    Email         = $"accounts@{slug}{rng.Next(10,99)}.com.au",
                    Phone         = $"0{rng.Next(2,9)} {rng.Next(1000,9999)} {rng.Next(1000,9999)}",
                    Address       = $"{rng.Next(1,500)} {streets[rng.Next(streets.Length)]}, {cities[rng.Next(cities.Length)]}",
                    Industry      = industries[rng.Next(industries.Length)],
                    ABN           = $"{rng.Next(10,99)} {rng.Next(100,999)} {rng.Next(100,999)} {rng.Next(100,999)}",
                    Notes         = rng.Next(4) == 0 ? "Long-standing client." : null,
                    CreatedAt     = RandomPast(rng, 730),
                    UpdatedAt     = RandomPast(rng, 90),
                };
            }).ToList();
            db.Clients.AddRange(allClientEntries);
            db.SaveChanges();
        }

        // Tasks
        if (needsTasks)
        {
            var taskTitles = new[]
            {
                "Prepare individual tax return", "Prepare company tax return",
                "Prepare trust tax return", "Prepare SMSF annual return",
                "Prepare partnership tax return", "Lodge BAS for client",
                "Lodge IAS for client", "Prepare financial statements",
                "Conduct audit fieldwork", "Complete audit report",
                "Review draft financial statements", "Prepare management accounts",
                "Payroll processing monthly", "Payroll tax return lodgement",
                "Prepare FBT return", "PAYG withholding reconciliation",
                "STP finalisation", "Review aged debtors ledger",
                "Bank reconciliation client", "Debtors creditors reconciliation",
                "Prepare cash flow forecast", "Compile board report",
                "Schedule client review meeting", "Send engagement letter",
                "File signed financial statements", "Upload documents to portal",
                "Obtain ATO portal access", "Check ATO debt position",
                "ASIC company statement review", "Respond to ATO correspondence",
                "Prepare objection to ATO", "Advise on CGT event",
                "Advise on Division 7A loan", "Superannuation guarantee check",
                "Year-end adjusting journals", "Fixed asset register reconciliation",
                "Depreciation schedule review", "Stocktake assistance",
                "Review internal controls", "Draft management letter",
                "Prepare ATO instalment variation", "Set up Xero for new client",
                "MYOB data migration", "Prepare business valuation",
                "Due diligence review", "Prepare grant application",
            };
            var descriptions = new[]
            {
                "ATO lodgement due date approaching.",
                "Coordinate with client to obtain missing source documents.",
                "Requires partner sign-off before lodging.",
                "Follow up client for signed engagement letter.",
                "Cross-check with prior year before finalising.",
                null, null, null,
            };
            var statuses   = Enum.GetValues<BandTaskStatus>();
            var priorities = Enum.GetValues<TaskPriority>();

            var tasks = Enumerable.Range(0, 1000).Select(_ => new BandTask
            {
                Title       = taskTitles[rng.Next(taskTitles.Length)],
                Description = descriptions[rng.Next(descriptions.Length)],
                Status      = statuses[rng.Next(statuses.Length)],
                Priority    = priorities[rng.Next(priorities.Length)],
                DueDate     = rng.Next(3) == 0 ? null : RandomDate(rng, -60, 120),
                AssignedTo  = rng.Next(4) == 0 ? null : userDisplayNames[rng.Next(userDisplayNames.Count)],
                CreatedAt   = RandomPast(rng, 365),
                UpdatedAt   = RandomPast(rng, 30),
            }).ToList();
            db.Tasks.AddRange(tasks);
            db.SaveChanges();
        }

        // Documents
        if (needsDocs)
        {
            var docTitles = new[]
            {
                "Individual Tax Return", "Company Tax Return", "Trust Tax Return",
                "SMSF Annual Return", "Financial Statements", "Audit Report",
                "Management Letter", "Engagement Letter", "Representation Letter",
                "BAS Quarterly", "IAS Monthly", "FBT Return", "Payroll Tax Return",
                "PAYG Summary", "Workpapers File", "Cash Flow Forecast",
                "Board Report", "Management Accounts", "Fixed Asset Register",
                "Depreciation Schedule", "ATO Correspondence", "ASIC Notice",
                "Client Deed", "Trust Deed", "Company Constitution",
                "Partnership Agreement", "Business Valuation Report",
                "Due Diligence Report", "Grant Application", "Tax Planning Report",
            };
            var categories = new[] { "Tax Return", "Financial Statements", "Audit",
                "Correspondence", "Legal", "Payroll", "Internal Workpapers", "Client Deed" };
            var fileTypes  = new[] { "pdf", "docx", "xlsx", "pdf", null };

            var docs = Enumerable.Range(0, 1000).Select(_ => new Document
            {
                Title         = docTitles[rng.Next(docTitles.Length)] + $" FY{2023 + rng.Next(3)}",
                Description   = rng.Next(3) == 0 ? null : "Refer to engagement file for supporting documents.",
                Category      = categories[rng.Next(categories.Length)],
                FileType      = fileTypes[rng.Next(fileTypes.Length)],
                FileSizeBytes = rng.Next(3) == 0 ? null : (long?)rng.Next(50_000, 8_000_000),
                UploadedAt    = RandomPast(rng, 400),
                UploadedBy    = userDisplayNames[rng.Next(userDisplayNames.Count)],
            }).ToList();
            db.Documents.AddRange(docs);
            db.SaveChanges();
        }

        // Bookkeeping
        if (needsBk)
        {
            var incomeDesc = new[]
            {
                "Professional fees tax compliance", "Audit engagement fee",
                "Business advisory fee", "Bookkeeping services monthly retainer",
                "Payroll processing fee", "SMSF administration fee",
                "Financial statement preparation fee", "Tax planning advisory fee",
                "Due diligence fee", "Consulting management accounts",
                "Corporate secretarial fee", "Software setup and training fee",
                "Business valuation fee", "Litigation support fee", "Grant writing fee",
            };
            var expenseDesc = new[]
            {
                "Office rent monthly", "Software subscription Xero",
                "Software subscription MYOB", "Software subscription HandiLedger",
                "Professional indemnity insurance", "CAANZ membership fees",
                "CPA Australia membership fees", "Staff CPD training",
                "Staff wages and salaries", "Payroll tax employer",
                "Superannuation contributions", "Telephone and internet",
                "Printing and stationery", "Postage and couriers",
                "IT support and maintenance", "Office cleaning",
                "Motor vehicle expenses", "Travel and accommodation",
                "Client entertainment", "Marketing and advertising",
                "Legal fees practice", "Accounting software licences",
            };
            var incomeCategories  = new[] { "Professional Fees", "Audit Fees", "Advisory Fees", "Retainer", "SMSF Fees" };
            var expenseCategories = new[] { "Rent", "Software", "Wages", "Insurance", "Professional Development", "IT", "Admin", "Marketing" };

            var entries = Enumerable.Range(0, 1000).Select(_ =>
            {
                var isIncome = rng.Next(2) == 0;
                return new BookkeepingEntry
                {
                    Type        = isIncome ? TransactionType.Income : TransactionType.Expense,
                    Description = isIncome ? incomeDesc[rng.Next(incomeDesc.Length)] : expenseDesc[rng.Next(expenseDesc.Length)],
                    Amount      = Math.Round((decimal)(rng.NextDouble() * (isIncome ? 9900 : 4900) + 500), 2),
                    Category    = isIncome ? incomeCategories[rng.Next(incomeCategories.Length)] : expenseCategories[rng.Next(expenseCategories.Length)],
                    Date        = RandomPast(rng, 730),
                    Reference   = rng.Next(3) == 0 ? null : $"INV-{rng.Next(10000, 99999)}",
                    Notes       = rng.Next(4) == 0 ? "Approved by practice manager." : null,
                    CreatedAt   = RandomPast(rng, 30),
                };
            }).ToList();
            db.BookkeepingEntries.AddRange(entries);
            db.SaveChanges();
        }

        // Binders
        if (needsBinders)
        {
            var binderClients = new[]
            {
                "Apex Building Group", "Blue Horizon Trading", "Crestwood Family Trust",
                "Delta Logistics", "Evergreen Properties", "Falcon Enterprises",
                "Goldfield Mining", "Harbour View Holdings", "Ironwood Constructions",
                "Jenkins Associates", "Keystone Capital", "Lakeside Medical",
                "Meridian Transport", "Northgate Retail", "Orchard Lane Restaurants",
                "Pacific Rim Imports", "Quantum IT Solutions", "Riverside Aged Care",
                "Summit Engineering", "Thornton Family SMSF", "Unity Health Services",
                "Vanguard Property", "Westfield Hospitality", "Xcelerate Technologies",
                "Yellowstone Agriculture",
            };
            var periods     = new[] { "FY2023", "FY2024", "FY2025", "Q1 FY2026", "Q2 FY2026", "Q3 FY2026", "H1 FY2025", "H2 FY2025" };
            var binTypes    = Enum.GetValues<BinderType>();
            var binStatuses = new[] { "Preparation", "Review", "Approval", "Complete", "OnHold" };

            var binders = Enumerable.Range(0, 1000).Select(_ =>
            {
                var client  = binderClients[rng.Next(binderClients.Length)];
                var period  = periods[rng.Next(periods.Length)];
                var created = RandomPast(rng, 500);
                return new Binder
                {
                    Title        = $"{client} {period}",
                    Type         = binTypes[rng.Next(binTypes.Length)],
                    Status       = binStatuses[rng.Next(binStatuses.Length)],
                    ClientName   = client,
                    Period       = period,
                    Notes        = rng.Next(4) == 0 ? "Reviewed and signed off by partner." : null,
                    AssignedToId = rng.Next(4) == 0 ? null : allUserIds[rng.Next(allUserIds.Count)],
                    DueDate      = created.AddDays(rng.Next(21, 150)),
                    CreatedAt    = created,
                    UpdatedAt    = created.AddDays(rng.Next(0, 30)),
                };
            }).ToList();
            db.Binders.AddRange(binders);
            db.SaveChanges();

            var statusFlow = new[] { "Preparation", "Review", "Approval", "Complete" };
            var histories  = new List<BinderHistory>();
            foreach (var binder in binders)
            {
                var steps = rng.Next(1, 4);
                var from  = "Preparation";
                var at    = binder.CreatedAt;
                for (int s = 0; s < steps && s < statusFlow.Length - 1; s++)
                {
                    var to  = statusFlow[s + 1];
                    var uid = rng.Next(3) == 0 ? (int?)null : allUserIds[rng.Next(allUserIds.Count)];
                    at      = at.AddDays(rng.Next(1, 14));
                    histories.Add(new BinderHistory
                    {
                        BinderId       = binder.Id,
                        FromStatus     = from,
                        ToStatus       = to,
                        AssignedToId   = uid,
                        AssignedToName = uid.HasValue ? userDisplayNames[rng.Next(userDisplayNames.Count)] : null,
                        ActionNote     = s == 0 ? "File reviewed; moved to partner review."
                                       : s == 1 ? "Partner reviewed; sent for final approval."
                                       : "Approved and filed. Lodgement confirmed.",
                        ChangedBy      = userDisplayNames[rng.Next(userDisplayNames.Count)],
                        ChangedAt      = at,
                    });
                    from = to;
                }
            }
            foreach (var chunk in histories.Chunk(500))
            {
                db.BinderHistories.AddRange(chunk);
                db.SaveChanges();
            }
        }
    }

    private static DateTime RandomPast(Random rng, int maxDaysAgo)
        => DateTime.UtcNow.AddDays(-rng.Next(1, maxDaysAgo + 1));

    private static DateTime RandomDate(Random rng, int minDaysFromNow, int maxDaysFromNow)
        => DateTime.UtcNow.AddDays(rng.Next(minDaysFromNow, maxDaysFromNow + 1));

    public static void SeedWorkCodes(AppDbContext db)
    {
        if (db.WorkCodes.Any()) return;

        var codes = new[]
        {
            ("TAX",  "Tax Compliance",        "Income tax returns, BAS, and compliance lodgements.",                  220m),
            ("AUD",  "Audit",                 "Statutory and internal audit engagements.",                            280m),
            ("ACC",  "Accounting",            "Financial statement preparation and review.",                          200m),
            ("ADV",  "Advisory",              "Business advisory, planning, and strategy engagements.",               300m),
            ("BKP",  "Bookkeeping",           "Day-to-day bookkeeping, ledger maintenance, and reconciliations.",     120m),
            ("PAY",  "Payroll",               "Payroll processing, STP reporting, and payroll tax.",                  130m),
            ("SMF",  "SMSF",                  "Self-managed superannuation fund administration and compliance.",      260m),
            ("FBT",  "FBT Compliance",        "Fringe benefits tax return preparation and lodgement.",                220m),
            ("CGT",  "Capital Gains Tax",     "CGT calculations, rollovers, and concessions.",                        240m),
            ("EST",  "Estate & Succession",   "Estate planning, trust structuring, and succession advice.",           320m),
            ("VAL",  "Business Valuation",    "Business and share valuations for transactions or disputes.",          350m),
            ("DUE",  "Due Diligence",         "Financial and tax due diligence for acquisitions.",                    340m),
            ("CFO",  "Virtual CFO",           "Part-time CFO services including forecasting and reporting.",          310m),
            ("COM",  "Company Secretarial",   "ASIC lodgements, minutes, and company maintenance.",                   150m),
            ("ADM",  "Administration",        "General administrative and internal practice tasks.",                   80m),
        };

        db.WorkCodes.AddRange(codes.Select(c => new WorkCode
        {
            Code        = c.Item1,
            Name        = c.Item2,
            Description = c.Item3,
            DefaultRate = c.Item4,
            IsActive    = true,
            CreatedAt   = DateTime.UtcNow,
        }));
        db.SaveChanges();
    }
}
