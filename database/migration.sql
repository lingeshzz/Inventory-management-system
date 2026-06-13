-- E-Commerce Integration Migration Script

-- 1. Modify existing customers table to support authentication
ALTER TABLE customers MODIFY email VARCHAR(100) NULL;
ALTER TABLE customers ADD CONSTRAINT unique_customer_email UNIQUE (email);
ALTER TABLE customers ADD COLUMN password_hash VARCHAR(255) NULL;

-- 2. Create product_images table for multiple images per product
CREATE TABLE IF NOT EXISTS product_images (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    image_path VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- 3. Create shopping cart table
CREATE TABLE IF NOT EXISTS cart (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- 4. Create cart_items table
CREATE TABLE IF NOT EXISTS cart_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cart_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cart_id) REFERENCES cart(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- 5. Create orders table
CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(50) NOT NULL UNIQUE,
    customer_id INT NOT NULL,
    warehouse_id INT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'Pending',
    discount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    tax DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    shipping_address TEXT NULL,
    payment_method VARCHAR(50) NOT NULL DEFAULT 'Card',
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
    FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- 6. Create order_items table
CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    price DECIMAL(12, 2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- 7. Seed new categories
INSERT INTO categories (name, description) VALUES
('💻 Computers & Accessories', 'Laptops, desktops, monitors, storage devices and accessories'),
('Laptops', 'Portable personal computers'),
('Desktop computers', 'Stationary work stations and rigs'),
('Monitors', 'High definition display monitors'),
('Keyboards and mice', 'Input peripherals and gear'),
('External storage devices', 'Portable SSDs, HDDs, and flash media'),
('Webcams', 'Video conferencing and streaming cameras'),
('🎧 Audio Devices', 'Headphones, earbuds, speakers, and sound setups'),
('Headphones', 'Over-ear and on-ear audio headphones'),
('Earbuds', 'Wireless and wired in-ear buds'),
('Bluetooth speakers', 'Portable outdoor and home audio speakers'),
('Soundbars', 'Home theater television soundbars'),
('Microphones', 'Voice recording and podcasting mics')
ON DUPLICATE KEY UPDATE description=VALUES(description);
