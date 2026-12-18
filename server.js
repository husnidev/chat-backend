const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mysql = require('mysql2/promise');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors:{ origin: '*'}
});

//  Connect to Mysql database
const pool = mysql.createPool({
  host: process.env.HOSTNAME_DB || 'localhost',
  user: process.env.USERNAME_DB,
  password: process.env.PASSWORD_DB,
  database: process.env.DATABASE_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0 
});

// Check database connection
pool.getConnection()
  .then(conn => {
    console.log('Connected to Mysql database');
    conn.release();
  })
  .catch(err => {
    console.error('Error connecting to Mysql database:', err);
  })

  let onlineUsers = {}; // { socketId: { userId, name }}
  
  io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    //  1. Join + save user to database
    socket.on('join', async ({ userId, name}) => {
      try {
        await pool.query('INSERT INTO users (id, name) VALUES (?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name)', [userId, name]);
      } catch (err){
        console.error('Error saving user to database:', err.message);
      }

      onlineUsers[socket.id] = { userId, name};
      io.emit('onliine_users', Object.values(onlineUsers));
    });

    // 2. Join room + save history to database
    socket.on('join_room', async(roomId)=>{
      socket.join(roomId);
      try{
        const [rows] = await pool.query('SELECT * FROM messages WHERE room_id = ? ORDER BY created_at ASC LIMIT 200', [roomId]);
        // Format the messages to send only necessary fields
        const history = rows.map(r => ({
          id: r.id,
          roomId: r.room_id,
          senderId: r.sender_id,
          senderName: r.sender_name,
          text: r.text,
          createdAt: r.created_at
        }));
        socket.emit('chat_history', history);
      }catch(err){
        console.error('Error fetching chat history:', err.message);
      }
    });

    // 3. Send message + save to database
    socket.on('send_message', async(data) =>{
      const newMessage ={
        id: Date.now().toString()+'_'+Math.random().toString(36).substring(2, 5), 
        roomId: data.roomId,
        senderId: data.senderId,
        senderName: data.senderId,
        text: data.text,
        createdAt: new Date().toISOString(),
      };

      try{
        await pool.query('INSER INTO messages (id, room_id, sender_id, sender_name, text, created_at) VALUES (?, ?, ?, ?, ?, ?)', [newMessage.id, newMessage.roomId, newMessage.senderId, newMessage.senderName, newMessage.text, newMessage.createdAt]);
      }catch(err){
        console.error('Error saving message to database:', err.message);
      }

      io.to(data.roomId).emit('receive_message', newMessage);
    });

    // 4. Typing
    socket.on('typing', ({roomId, name}) => {
      socket.to(roomId).emit('user_typing', { name });
    });

    socket.on('stop_typing', ({ roomId}) => {
      socket.to(roomId).emit('user_stop_typing');
    });

    socket.on('disconnect', () => {
      delete onlineUsers[socket.id];
      io.emit('online_users', Object.values(onlineUsers));
      console.log('A user disconnected:', socket.id);
    });
  });

// Additional API endpoints for fetching online users and chat history
app.get('/api/users', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM users ORDER BY name ASC');
    res.json(rows);
  } catch(err){
    res.status(500).json({ error: err.message });
  }
});

app.get('/', (req, res) => res.send('Chat server is running + connected to Mysql database'));

server.listen(process.env.PORT || 3000, () => {
  console.log('Server is running on port ' + (process.env.PORT || 3000));
});