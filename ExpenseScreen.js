import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  Button,
  FlatList,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

export default function ExpenseScreen() {
  const db = useSQLiteContext();

  const [expenses, setExpenses] = useState([]);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');

  const [filter, setFilter] = useState('all');

  const [total, setTotal] = useState(0);
  const [categoryTotals, setCategoryTotals] = useState({});

  const [editingId, setEditingId] = useState(null);
  const [isEditing, setIsEditing] = useState(false);


  const loadExpenses = async () => {
  let query = 'SELECT * FROM expenses ORDER BY id DESC;';

  if (filter === 'week') {
    query = `
      SELECT * FROM expenses
      WHERE date >= date('now', 'weekday 0', '-6 days')
      ORDER BY id DESC;
    `;
  } else if (filter === 'month') {
    query = `
      SELECT * FROM expenses
      WHERE strftime('%Y-%m', date) = strftime('%Y-%m', 'now')
      ORDER BY id DESC;
    `;
  }

  const rows = await db.getAllAsync(query);
  setExpenses(rows);
  computeTotals(rows);

};




  const addExpense = async () => {
    const amountNumber = parseFloat(amount);

    if (isNaN(amountNumber) || amountNumber <= 0) {
      // Basic validation: ignore invalid or non-positive amounts
      return;
    }

    const trimmedCategory = category.trim();
    const trimmedNote = note.trim();

    if (!trimmedCategory) {
      // Category is required
      return;
    }

const today = new Date().toISOString().split("T")[0]; 

    await db.runAsync(
      'INSERT INTO expenses (amount, category, note, date) VALUES (?, ?, ?, ?);',
      [amountNumber, trimmedCategory, trimmedNote || null, today]
    );

    setAmount('');
    setCategory('');
    setNote('');

    loadExpenses();
  };

  const updateExpense = async () => {
    const amountNumber = parseFloat(amount);

    if (isNaN(amountNumber) || amountNumber <= 0) return;

    const trimmedCategory = category.trim();
    const trimmedNote = note.trim();

    const today = new Date().toISOString().split("T")[0];

    await db.runAsync(
      `UPDATE expenses
      SET amount = ?, category = ?, note = ?, date = ?
      WHERE id = ?;`,
      [amountNumber, trimmedCategory, trimmedNote || null, today, editingId]
    );

    setAmount('');
    setCategory('');
    setNote('');
    setIsEditing(false);
    setEditingId(null);

    loadExpenses();
  };



  const deleteExpense = async (id) => {
    await db.runAsync('DELETE FROM expenses WHERE id = ?;', [id]);
    loadExpenses();
  };


  const computeTotals = (rows) => {
    const overall = rows.reduce((sum, item) => sum + Number(item.amount), 0);
    setTotal(overall);

    const categoryMap = {};
    rows.forEach((item) => {
      if (!categoryMap[item.category]) categoryMap[item.category] = 0;
      categoryMap[item.category] += Number(item.amount);
    });

    setCategoryTotals(categoryMap);
  };


  const renderExpense = ({ item }) => (
    <View style={styles.expenseRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.expenseAmount}>${Number(item.amount).toFixed(2)}</Text>
        <Text style={styles.expenseCategory}>{item.category}</Text>
        {item.note ? <Text style={styles.expenseNote}>{item.note}</Text> : null}
      </View>

      <TouchableOpacity
        onPress={() => {
          setEditingId(item.id);
          setAmount(String(item.amount));
          setCategory(item.category);
          setNote(item.note || '');
          setIsEditing(true);
        }}
      >
        <Text style={{ color: '#93c5fd', marginRight: 12 }}>Edit</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => deleteExpense(item.id)}>
        <Text style={styles.delete}>✕</Text>
      </TouchableOpacity>
    </View>
  );

  useEffect(() => {
    async function setup() {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS expenses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          amount REAL NOT NULL,
          category TEXT NOT NULL,
          note TEXT,
          date TEXT NOT NULL
        );
      `);

      await loadExpenses();
    }

    setup();
  }, []);

  useEffect(() => {
  loadExpenses();
}, [filter]);




  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.heading}>Student Expense Tracker</Text>

      <View style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Amount (e.g. 12.50)"
          placeholderTextColor="#9ca3af"
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />
        <TextInput
          style={styles.input}
          placeholder="Category (Food, Books, Rent...)"
          placeholderTextColor="#9ca3af"
          value={category}
          onChangeText={setCategory}
        />
        <TextInput
          style={styles.input}
          placeholder="Note (optional)"
          placeholderTextColor="#9ca3af"
          value={note}
          onChangeText={setNote}
        />
        <Button
      title={isEditing ? "Save Changes" : "Add Expense"}
      onPress={isEditing ? updateExpense : addExpense}
    />
      </View>




      <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginBottom: 12 }}>
        <TouchableOpacity onPress={() => setFilter('all')}>
          <Text style={{ color: filter === 'all' ? '#fbbf24' : '#fff' }}>All</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setFilter('week')}>
          <Text style={{ color: filter === 'week' ? '#fbbf24' : '#fff' }}>This Week</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setFilter('month')}>
          <Text style={{ color: filter === 'month' ? '#fbbf24' : '#fff' }}>This Month</Text>
        </TouchableOpacity>
      </View>


      <View style={{ marginBottom: 16 }}>
        <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>
          Total Spending: ${total.toFixed(2)}
        </Text>

        <Text style={{ color: '#9ca3af', marginTop: 8, fontSize: 16 }}>
          By Category:
        </Text>

        {Object.keys(categoryTotals).map((cat) => (
          <Text key={cat} style={{ color: '#e5e7eb' }}>
            • {cat}: ${categoryTotals[cat].toFixed(2)}
          </Text>
        ))}
      </View>


      <FlatList
        data={expenses}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderExpense}
        ListEmptyComponent={
          <Text style={styles.empty}>No expenses yet.</Text>
        }
      />

      <Text style={styles.footer}>
        Enter your expenses and they’ll be saved locally with SQLite.
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#111827' },
  heading: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 16,
  },
  form: {
    marginBottom: 16,
    gap: 8,
  },
  input: {
    padding: 10,
    backgroundColor: '#1f2937',
    color: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#374151',
  },
  expenseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1f2937',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  expenseAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fbbf24',
  },
  expenseCategory: {
    fontSize: 14,
    color: '#e5e7eb',
  },
  expenseNote: {
    fontSize: 12,
    color: '#9ca3af',
  },
  delete: {
    color: '#f87171',
    fontSize: 20,
    marginLeft: 12,
  },
  empty: {
    color: '#9ca3af',
    marginTop: 24,
    textAlign: 'center',
  },
  footer: {
    textAlign: 'center',
    color: '#6b7280',
    marginTop: 12,
    fontSize: 12,
  },
});
