-- Seed Data for Inventory Management System

-- 1. Roles
INSERT INTO roles (id, name, description) VALUES
(1, 'Admin', 'Full system access, manage users, configure settings, view reports'),
(2, 'Manager', 'Manage products, suppliers, purchases, sales, and view reports'),
(3, 'Staff', 'View inventory, create sales, and record stock adjustments');

-- 2. Users (Passwords are all encrypted with bcrypt; plaintext is Admin@123, Manager@123, Staff@123)
-- Admin@123: $2a$10$8.Xy7h3eK.2uY1u1L.C.ueh2Z6Jv5fX/W2Xf/X1p7J2t.D1vLpC8b
-- Manager@123: $2a$10$N2vF7.O4HwI.Gk260FwW5.hEwT.Fk260FwW5/x86x5P1mS5WvE/U6
-- Staff@123: $2a$10$4p.673XzDqg.yC51Hh8X9.O5K/B8vLpC8bWp6d2vF.j6p/B4vLpC8b
-- Note: We will overwrite these with exact bcrypt hashes during the automatic node seed initialization.
INSERT INTO users (id, name, email, password_hash, role_id) VALUES
(1, 'System Administrator', 'admin@company.com', '$2a$10$wBskvXqCj1bVvJ22H0hR0.nN9g/CgK7HhA5H22bX80j59C75x24Qe', 1),
(2, 'Operations Manager', 'manager@company.com', '$2a$10$wBskvXqCj1bVvJ22H0hR0.nN9g/CgK7HhA5H22bX80j59C75x24Qe', 2),
(3, 'Sales Clerk', 'staff@company.com', '$2a$10$wBskvXqCj1bVvJ22H0hR0.nN9g/CgK7HhA5H22bX80j59C75x24Qe', 3);

-- 3. Categories
INSERT INTO categories (id, name, description) VALUES
(1, 'Electronics', 'Laptops, mobile phones, tablets, and accessories'),
(2, 'Office Supplies', 'Pens, notebooks, desks, chairs, and stationery'),
(3, 'Computer Hardware', 'RAM, SSDs, graphics cards, and motherboards'),
(4, 'Apparel', 'Clothing, footwear, and company merchandise'),
(5, 'Kitchenware', 'Coffee machines, mugs, and kitchen equipment');

-- 4. Warehouses
INSERT INTO warehouses (id, name, location, manager_name, capacity) VALUES
(1, 'Primary Central Warehouse', '123 Industrial Parkway, Sector 4', 'John Miller', 5000),
(2, 'East Coast Distribution Center', '456 Logistics Blvd, Suite A', 'Sarah Jenkins', 3000),
(3, 'West Coast Transit Hub', '789 Pacific Route, Dock 12', 'David Chen', 2000);

-- 5. Suppliers
INSERT INTO suppliers (id, name, company_name, contact_person, email, phone, address) VALUES
(1, 'Apex Electronics Corp', 'Apex Inc.', 'Alex Rivera', 'sales@apexcorp.com', '+1-555-0199', '100 Silicon Way, San Jose, CA'),
(2, 'Global Stationers Ltd', 'Global Stationers', 'Emma Watson', 'support@globalstationers.com', '+1-555-0144', '200 Paper St, Boston, MA'),
(3, 'HyperTech Semiconductors', 'HyperTech Inc.', 'Kenji Tanaka', 'orders@hypertech.com', '+81-3-5555-0122', 'Chiyoda-ku, Tokyo, Japan');

-- 6. Customers
INSERT INTO customers (id, name, email, phone, address) VALUES
(1, 'Acme Corporation', 'billing@acme.com', '+1-555-0210', '123 Main St, New York, NY'),
(2, 'Retail General Store', 'info@retailgeneral.com', '+1-555-0220', '456 Market Rd, Chicago, IL'),
(3, 'TechSolutions LLC', 'contact@techsolutions.com', '+1-555-0230', '789 Innovation Dr, Seattle, WA');

-- 7. Products
INSERT INTO products (id, name, sku, barcode, category_id, brand, cost_price, selling_price, quantity, reorder_level, unit_type, image_path, description) VALUES
(1, 'ProBook Laptop 15"', 'LAP-PRO-15', '8801234567890', 1, 'ProBook', 650.00, 899.99, 150, 15, 'pcs', NULL, 'High performance business laptop with 16GB RAM and 512GB SSD'),
(2, 'USB-C Charging Cable 2m', 'CAB-USBC-2', '8801234567891', 1, 'LinkTech', 5.00, 14.99, 500, 50, 'pcs', NULL, 'Durable braided USB-C to USB-C fast charging cable'),
(3, 'Ergonomic Mesh Office Chair', 'CHR-ERGO-01', '8801234567892', 2, 'FlexFit', 120.00, 199.99, 45, 10, 'pcs', NULL, 'Breathable mesh high-back chair with adjustable lumbar support'),
(4, 'DDR4 16GB Desktop RAM 3200MHz', 'RAM-DDR4-16', '8801234567893', 3, 'Crucial', 35.00, 59.99, 120, 20, 'pcs', NULL, 'High speed desktop memory module for gaming and productivity'),
(5, 'Wireless Bluetooth Mouse', 'MOU-WIRE-BT', '8801234567894', 1, 'LogiTech', 15.00, 29.99, 230, 25, 'pcs', NULL, 'Silent click multi-device wireless Bluetooth mouse');

-- 8. Warehouse Stock (Distribute product quantities across warehouses)
INSERT INTO warehouse_stock (product_id, warehouse_id, quantity, reserved_quantity, opening_stock) VALUES
(1, 1, 100, 10, 100),
(1, 2, 50, 0, 50),
(2, 1, 300, 0, 300),
(2, 2, 200, 50, 200),
(3, 1, 30, 2, 30),
(3, 3, 15, 0, 15),
(4, 1, 80, 0, 80),
(4, 2, 40, 0, 40),
(5, 1, 150, 5, 150),
(5, 3, 80, 0, 80);

-- 9. Product Batches
INSERT INTO product_batches (id, product_id, warehouse_id, batch_number, serial_number, quantity, manufacturing_date, expiry_date) VALUES
(1, 1, 1, 'B-LAP-001', 'SN-LP-99882', 50, '2026-01-10', '2029-01-10'),
(2, 1, 1, 'B-LAP-002', 'SN-LP-99883', 50, '2026-02-15', '2029-02-15'),
(3, 4, 1, 'B-RAM-109', NULL, 80, '2025-10-01', '2028-10-01'),
(4, 4, 2, 'B-RAM-110', NULL, 40, '2025-11-12', '2028-11-12');

-- 10. Settings
INSERT INTO settings (id, key_name, value_text) VALUES
(1, 'company_name', 'TechCorp Logistics Ltd'),
(2, 'company_email', 'contact@techcorplogistics.com'),
(3, 'company_phone', '+1-800-555-0100'),
(4, 'company_address', '99 Enterprise Way, Suite 400, Chicago IL'),
(5, 'currency', 'USD'),
(6, 'tax_rate', '8.25'),
(7, 'low_stock_notification', 'true'),
(8, 'expiry_alert_days', '60');

-- 11. Notifications
INSERT INTO notifications (id, type, message, is_read) VALUES
(1, 'System', 'Welcome to the TechCorp Logistics Inventory Management System! Default admin, manager, and staff accounts have been seeded.', FALSE),
(2, 'Low Stock', 'Ergonomic Mesh Office Chair (CHR-ERGO-01) is running low on stock in West Coast Transit Hub (15 remaining).', FALSE);

-- 12. Audit Logs
INSERT INTO audit_logs (id, user_id, user_email, action, module, description, ip_address) VALUES
(1, 1, 'admin@company.com', 'Database Seeding', 'Database', 'Initial system installation and seeding successfully executed.', '127.0.0.1');
