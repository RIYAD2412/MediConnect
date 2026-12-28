const express = require('express');
const { readData, updateData } = require('../lib/jsonStore');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  const data = await readData();
  const notifications = data.notifications
    .filter(notification => notification.userId === req.user.id)
    .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
    .slice(0, 100);
  res.json({ notifications });
});

router.post('/read-all', authenticate, async (req, res) => {
  await updateData(data => {
    for (const notification of data.notifications) {
      if (notification.userId === req.user.id) notification.isRead = true;
    }
  });
  res.json({ message: 'Notifications marked as read' });
});

router.post('/:id/read', authenticate, async (req, res) => {
  const found = await updateData(data => {
    const notification = data.notifications.find(item => item.id === req.params.id && item.userId === req.user.id);
    if (!notification) return false;
    notification.isRead = true;
    return true;
  });
  if (!found) return res.status(404).json({ message: 'Notification not found' });
  res.json({ message: 'Notification marked as read' });
});

module.exports = router;
