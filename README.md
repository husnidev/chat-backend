Langkah - langkah yang perlu disiapkan sebelum menjalankan aplikasinya:

1. install dependensi express, socket.io dan cors

``` npm install express socket.io cors  ```

2.  install dependensi mysql2

``` npm install mysql2 ```

3. install dependensi dotenv

``` npm install dotenv --save ```

4. siapkan struktur tabel di dalam database chatapp_db

 ```
CREATE DATABASE chatapp_db;
USE chatapp_db;

CREATE TABLE users (
  id VARCHAR(100) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE messages (
  id VARCHAR(50) PRIMARY KEY,
  room_id VARCHAR(200) NOT NULL,
  sender_id VARCHAR(100) NOT NULL,
  sender_name VARCHAR(100) NOT NULL,
  text TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_room (room_id)
);
 ```
5.  Menjalankan aplikasinya

``` node server.js ```

