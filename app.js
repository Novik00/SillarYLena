const express = require('express');
const dotenv = require('dotenv');

const conectarDB = require('./config/database');

const crearMesas = require('./services/crearMesas');
const mesaRoutes = require('./routes/mesaRoutes');
const platoRoutes = require('./routes/platoRoutes');
const menuDelDiaRoutes = require('./routes/menuDelDiaRoutes');
const cuentaRoutes = require('./routes/cuentaRoutes');
const pedidoRoutes = require('./routes/pedidoRoutes');
const pagoRoutes = require('./routes/pagoRoutes');
const meseroRoutes = require('./routes/meseroRoutes');
const adminRoutes = require('./routes/adminRoutes');
const crearAdmin = require('./services/crearAdmin');
const cajeroRoutes = require('./routes/cajeroRoutes');
const cajaRoutes = require('./routes/cajaRoutes');
const cocineroRoutes = require('./routes/cocineroRoutes');
const chatRoutes = require('./routes/chatRoutes');
const documentoRoutes = require('./routes/documentoRoutes');
const inventarioRoutes = require('./routes/inventarioRoutes');
const recetaRoutes = require('./routes/recetaRoutes');

dotenv.config();

const app = express();

app.set('view engine', 'ejs');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api/mesas', mesaRoutes);
app.use('/api/platos', platoRoutes);
app.use('/api/menu-del-dia', menuDelDiaRoutes);
app.use('/api/cuentas', cuentaRoutes);
app.use('/api/pedidos', pedidoRoutes);
app.use('/api/pagos', pagoRoutes);
app.use('/api/meseros', meseroRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/cajeros', cajeroRoutes);
app.use('/api/caja', cajaRoutes);
app.use('/api/cocina', cocineroRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/documentos', documentoRoutes);
app.use('/api/inventario', inventarioRoutes);
app.use('/api/recetas', recetaRoutes);

app.use(express.static('public'));

app.get('/', (req, res) => {
    res.render('inicio/index');
});
app.get('/acceso', (req, res) => {
    res.render('inicio/acceso');
});
app.get('/acceso/admin', (req, res) => {
    res.render('admin/login');
});
app.get('/admin', (req, res) => {
    res.render('admin/index');
});
app.get('/admin/platos', (req, res) => {
    res.render('admin/platos');
});
app.get('/admin/menu-del-dia', (req, res) => {
    res.render('admin/menu-del-dia');
});
app.get('/admin/mesas', (req, res) => {
    res.render('admin/mesas');
});
app.get('/admin/personal', (req, res) => {
    res.render('admin/personal');
});
app.get('/admin/meseros', (req, res) => {
    res.render('admin/meseros');
});
app.get('/admin/cajeros', (req, res) => {
    res.render('admin/cajeros');
});
app.get('/admin/cocineros', (req, res) => {
    res.render('admin/cocineros');
});
app.get('/acceso/cocina', (req, res) => {
    res.render('cocina/login');
});
app.get('/cocina', (req, res) => {
    res.render('cocina/index');
});
app.get('/acceso/mesero', (req, res) => {
    res.render('mesero/login');
});
app.get('/mesero', (req, res) => {
    res.render('mesero/index');
});
app.get('/acceso/caja', (req, res) => {
    res.render('caja/login');
});

app.get('/caja', (req, res) => {
    res.render('caja/index');
});
app.get('/menu/:codigoMesa', (req, res) => {
    res.render('comensal/menu', {
        codigoMesa: req.params.codigoMesa
    });
});

app.get('/admin/inventario', (req, res) => {
    res.render('admin/inventario');
});


const PORT = process.env.PORT || 3000;

const iniciarServidor = async () => {
    await conectarDB();
    await crearMesas();
    await crearAdmin();

    app.listen(PORT, () => {
        console.log(`Servidor funcionando en http://localhost:${PORT}`);
    });
};

iniciarServidor();