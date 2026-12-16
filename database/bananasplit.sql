CREATE DATABASE IF NOT EXISTS bananasplit;
USE bananasplit;

DROP TABLE IF EXISTS REVIEW;
DROP TABLE IF EXISTS ALBUM_RECIPE;
DROP TABLE IF EXISTS ALBUM;
DROP TABLE IF EXISTS PREPARATION_STEP;
DROP TABLE IF EXISTS RECIPE_INGREDIENT;
DROP TABLE IF EXISTS RECIPE;
DROP TABLE IF EXISTS INGREDIENT;
DROP TABLE IF EXISTS USER;

CREATE TABLE USER (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    bio TEXT,
    date_of_birth DATE,
    profile_picture_url VARCHAR(255),
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE INGREDIENT (
    ingredient_id INT AUTO_INCREMENT PRIMARY KEY,
    ingredient_name VARCHAR(100) NOT NULL,
    alcohol_degree FLOAT DEFAULT 0.0,
    allergens VARCHAR(100),
    average_price DECIMAL(5,2),
    image_url VARCHAR(255),
    is_legal BOOLEAN DEFAULT TRUE,
    category_name VARCHAR(50) NOT NULL
);

CREATE TABLE RECIPE (
    recipe_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(100) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description TEXT,
    photo_url VARCHAR(255),
    preparation_time INT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES USER(user_id) ON DELETE CASCADE,
    glass_name VARCHAR(50) NOT NULL,
    capacity_cl INT NOT NULL
);

CREATE TABLE ALBUM (
    album_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(40) NOT NULL,
    color CHAR(7) NOT NULL DEFAULT '#f4a261',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES USER(user_id) ON DELETE CASCADE,
    UNIQUE KEY uq_album_owner_name (user_id, name)
);

CREATE TABLE ALBUM_RECIPE (
    album_id INT NOT NULL,
    recipe_id INT NOT NULL,
    PRIMARY KEY (album_id, recipe_id),
    FOREIGN KEY (album_id) REFERENCES ALBUM(album_id) ON DELETE CASCADE,
    FOREIGN KEY (recipe_id) REFERENCES RECIPE(recipe_id) ON DELETE CASCADE
);

CREATE TABLE RECIPE_INGREDIENT (
    recipe_id INT NOT NULL,
    ingredient_id INT NOT NULL,
    quantity DECIMAL(5,2) NOT NULL,
    unit_of_measure VARCHAR(20) NOT NULL,
    PRIMARY KEY (recipe_id, ingredient_id),
    FOREIGN KEY (recipe_id) REFERENCES RECIPE(recipe_id) ON DELETE CASCADE,
    FOREIGN KEY (ingredient_id) REFERENCES INGREDIENT(ingredient_id)
);

CREATE TABLE PREPARATION_STEP (
    step_id INT AUTO_INCREMENT PRIMARY KEY,
    recipe_id INT NOT NULL,
    step_number INT NOT NULL,
    instruction TEXT NOT NULL,
    FOREIGN KEY (recipe_id) REFERENCES RECIPE(recipe_id) ON DELETE CASCADE
);

CREATE TABLE REVIEW (
    review_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    recipe_id INT NOT NULL,
    rating INT CHECK (rating BETWEEN 1 AND 5),
    comment TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    Upvote BOOLEAN DEFAULT FALSE,
    Downvote BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (user_id) REFERENCES USER(user_id) ON DELETE CASCADE,
    FOREIGN KEY (recipe_id) REFERENCES RECIPE(recipe_id) ON DELETE CASCADE
);

-- Example data for testing purposes
INSERT INTO USER (user_id, username, bio, date_of_birth, profile_picture_url, email, password) VALUES
(1, 'Antonin', 'I love drinking', '2008-03-22', 'https://example.com/profiles/antonin.jpg', 'antonin@example.com', 'password123'),
(2, 'Tom', 'I eat a lot', '2006-04-12', 'https://example.com/profiles/tom.jpg', 'tom@example.com', 'password123'),
(3, 'Delphine', 'Hello, hello', '2006-04-30', 'https://example.com/profiles/delphi.jpg', 'delphine@example.com', 'password123'),
(4, 'Eliot', 'I love bike', '2006-06-12', 'https://example.com/profiles/eliot.jpg', 'eliot@example.com', 'password123'),
(5, 'Olivier', 'I am not at home', '2006-04-12', 'https://example.com/profiles/olivier.jpg', 'olivier@example.com', 'password123');

INSERT INTO INGREDIENT (ingredient_id, ingredient_name, alcohol_degree, allergens, average_price, image_url, is_legal, category_name) VALUES
(1, 'Vodka', 40.0, NULL, 15.99, 'https://example.com/ingredients/vodka.jpg', TRUE, 'Alcohol'),
(2, 'White rum', 37.5, NULL, 18.50, 'https://example.com/ingredients/whiru.jpg', TRUE, 'Alcohol'),
(3, 'Pineapple juice', 0.0, NULL, 2.50, 'https://example.com/ingredients/pinea.jpg', TRUE, 'Juice'),
(4, 'Grenadine', 0.0, NULL, 3.20, 'https://example.com/ingredients/grena.jpg', TRUE, 'Syrup'),
(5, 'Lime juice', 0.0, NULL, 1.80, 'https://example.com/ingredients/lime.jpg', TRUE, 'Juice'),
(6, 'Milk', 0.0, 'Milk', 1.50, NULL, TRUE, 'Dairy'),
(7, 'Strawberries', 0.0, NULL, 3.50, NULL, TRUE, 'Fruit'),
(8, 'Raspberries', 0.0, NULL, 4.00, NULL, TRUE, 'Fruit'),
(9, 'Blueberries', 0.0, NULL, 3.80, NULL, TRUE, 'Fruit'),
(10, 'Vanilla ice cream', 0.0, 'Milk', 4.00, NULL, TRUE, 'Dairy'),
(11, 'Fresh mint', 0.0, NULL, 1.50, NULL, TRUE, 'Herb'),
(12, 'Sugar', 0.0, NULL, 1.00, NULL, TRUE, 'Sweetener'),
(13, 'Soda water', 0.0, NULL, 1.00, NULL, TRUE, 'Mixer'),
(14, 'Ice', 0.0, NULL, 0.50, NULL, TRUE, 'Other'),
(15, 'Espresso coffee', 0.0, NULL, 3.00, NULL, TRUE, 'Coffee');

INSERT INTO RECIPE (recipe_id, user_id, title, category, description, photo_url, preparation_time, glass_name, capacity_cl) VALUES
(1, 1, 'Pineapple Vodka', 'Cocktail', 'A fresh cocktail combining vodka, pineapple and lime.', 'https://images.unsplash.com/photo-1767065702391-38737d38ec10?auto=format&fit=crop&crop=entropy&w=800&h=550&q=80', 300, 'Highball', 30),
(2, 2, 'Rum Sunrise', 'Cocktail', 'A fruity rum cocktail with pineapple and grenadine.', 'https://images.unsplash.com/photo-1762883469122-c15463bbce28?auto=format&fit=crop&crop=entropy&w=800&h=550&q=80', 420, 'Hurricane', 30),
(3, 3, 'Lime Grenadine Fizz', 'Cocktail', 'A bright vodka cocktail with lime and grenadine.', 'https://images.unsplash.com/photo-1563227812-0ea4c22e6cc8?auto=format&fit=crop&crop=entropy&w=800&h=550&q=80', 300, 'Tumbler', 25),
(4, 4, 'Tropical Rum Cooler', 'Cocktail', 'A refreshing blend of white rum, pineapple and lime.', 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&crop=entropy&w=800&h=550&q=80', 480, 'Collins', 35),
(5, 5, 'Five Ingredient Punch', 'Punch', 'A balanced punch made with all five available ingredients.', 'https://images.unsplash.com/photo-1773809407789-fa0b42b6131c?auto=format&fit=crop&crop=entropy&w=800&h=550&q=80', 900, 'Punch glass', 40),
(6, 1, 'Strawberry, Raspberry and Blueberry Milkshake', 'Milkshake', 'A creamy milkshake blended with fresh strawberries, raspberries, blueberries and vanilla ice cream.', 'https://images.unsplash.com/photo-1579954115545-a95591f28bfc?auto=format&fit=crop&crop=entropy&w=800&h=550&q=80', 300, 'Milkshake glass', 35),
(9, 4, 'Mojito', 'Cocktail', 'A refreshing mix of white rum, mint, lime, sugar and soda water.', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&crop=entropy&w=800&h=550&q=80', 300, 'Highball', 30),
(10, 5, 'Cappuccino', 'Coffee', 'Espresso topped with steamed milk and a layer of milk foam.', 'https://images.unsplash.com/photo-1524671710025-d79530c2f957?auto=format&fit=crop&crop=entropy&w=800&h=550&q=80', 240, 'Cappuccino cup', 18);

INSERT INTO RECIPE_INGREDIENT (recipe_id, ingredient_id, quantity, unit_of_measure) VALUES
(1, 1, 4.00, 'cl'),
(1, 3, 12.00, 'cl'),
(1, 5, 2.00, 'cl'),
(2, 2, 5.00, 'cl'),
(2, 3, 12.00, 'cl'),
(2, 4, 1.00, 'cl'),
(3, 1, 4.00, 'cl'),
(3, 5, 3.00, 'cl'),
(3, 4, 1.00, 'cl'),
(4, 2, 5.00, 'cl'),
(4, 3, 15.00, 'cl'),
(4, 5, 2.00, 'cl'),
(5, 1, 3.00, 'cl'),
(5, 2, 3.00, 'cl'),
(5, 3, 15.00, 'cl'),
(5, 4, 1.00, 'cl'),
(5, 5, 2.00, 'cl'),
(6, 6, 15.00, 'cl'),
(6, 7, 50.00, 'g'),
(6, 8, 50.00, 'g'),
(6, 9, 50.00, 'g'),
(6, 10, 2.00, 'scoops'),
(9, 2, 5.00, 'cl'),
(9, 5, 2.00, 'cl'),
(9, 11, 8.00, 'leaves'),
(9, 12, 2.00, 'tsp'),
(9, 13, 10.00, 'cl'),
(9, 14, 1.00, 'cup'),
(10, 15, 3.00, 'cl'),
(10, 6, 12.00, 'cl');

INSERT INTO PREPARATION_STEP (step_id, recipe_id, step_number, instruction) VALUES
(1, 1, 1, 'Shake the vodka, pineapple juice and lime juice with ice, then strain into the glass.'),
(2, 2, 1, 'Shake the white rum and pineapple juice with ice, then add grenadine before serving.'),
(3, 3, 1, 'Shake the vodka and lime juice with ice, then pour over ice and add grenadine.'),
(4, 4, 1, 'Fill the glass with ice, add the white rum and pineapple juice, then finish with lime juice.'),
(5, 5, 1, 'Shake the vodka, white rum, pineapple juice and lime juice with ice, then add grenadine.'),
(6, 6, 1, 'Blend the strawberries, raspberries, blueberries, milk and vanilla ice cream until smooth.'),
(9, 9, 1, 'Muddle the mint, lime juice and sugar. Add white rum and ice, top with soda water, and stir gently.'),
(10, 10, 1, 'Prepare an espresso, steam the milk, and pour it over the espresso with milk foam on top.');

INSERT INTO REVIEW (review_id, user_id, recipe_id, rating, comment, upvote, downvote) VALUES
(1, 2, 1, 5, 'Fresh, fruity and well balanced.', FALSE, FALSE),
(2, 3, 2, 4, 'The pineapple and grenadine work very well together.', FALSE, FALSE),
(3, 4, 3, 4, 'A bright cocktail with a pleasant lime taste.', FALSE, FALSE),
(4, 5, 4, 5, 'Very refreshing and easy to drink.', FALSE, FALSE),
(5, 1, 5, 5, 'A complete and fruity punch with a nice citrus finish.', FALSE, FALSE);