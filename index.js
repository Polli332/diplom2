import express from "express";
import cors from "cors"; 
import { PrismaClient } from "@prisma/client";
import PDFDocument from 'pdfkit';
import { Buffer } from 'buffer';

const app = express();
app.use(cors()); 
const prisma = new PrismaClient();
const PORT = 3000;


app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// ==================== ЗАЯВИТЕЛИ ====================
app.get("/applicants", async (req, res) => {
  try {
    console.log('📋 Получение списка заявителей');
    const applicants = await prisma.applicant.findMany({ 
      include: { requests: true } 
    });
    console.log(`✅ Найдено ${applicants.length} заявителей`);
    res.json(applicants);
  } catch (error) {
    console.error('❌ Ошибка при получении заявителей:', error);
    res.status(500).json({ 
      error: 'Внутренняя ошибка сервера',
      details: error.message 
    });
  }
});

app.get("/applicants/:id", async (req, res) => {
  const { id } = req.params;
  const applicant = await prisma.applicant.findUnique({
    where: { id: Number(id) },
    include: { requests: true },
  });
  res.json(applicant);
});

app.post("/applicants", async (req, res) => {
  try {
    const { name, role, photo, password, email } = req.body;
    const applicant = await prisma.applicant.create({
      data: { name, role, photo, password, email },
    });
    res.json(applicant);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ==================== ОБНОВЛЕНИЕ ЗАЯВИТЕЛЯ ====================
app.put("/applicants/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, photo, password } = req.body;
    
    const updateData = { name, email };
    
    if (photo !== undefined) {
      updateData.photo = photo;
    }
    
    if (password && password.trim() !== '') {
      updateData.password = password;
    }
    
    const applicant = await prisma.applicant.update({
      where: { id: Number(id) },
      data: updateData,
    });
    
    res.json(applicant);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ==================== ЗАЯВКИ ====================
app.get("/requests", async (req, res) => {
  try {
    const requests = await prisma.request.findMany({
      include: { 
        applicant: true, 
        mechanic: true, 
        transport: true, 
        service: true 
      },
    });
    console.log(`Returning ${requests.length} requests`);
    res.json(requests);
  } catch (error) {
    console.error('Error fetching requests:', error);
    res.status(400).json({ error: error.message });
  }
});

app.get("/requests/:id", async (req, res) => {
  const { id } = req.params;
  const request = await prisma.request.findUnique({
    where: { id: Number(id) },
    include: { 
      applicant: true, 
      mechanic: true, 
      transport: true, 
      service: true 
    },
  });
  res.json(request);
});

app.post("/requests", async (req, res) => {
  try {
    const { problem, transportId, applicantId, mechanicId, serviceId, closedAt, status } = req.body;
    
    console.log('Creating request with data:', {
      problem,
      transportId,
      applicantId,
      mechanicId,
      serviceId,
      closedAt,
      status
    });
    
    const request = await prisma.request.create({
      data: { 
        problem, 
        transportId: Number(transportId), 
        applicantId: Number(applicantId), 
        mechanicId: mechanicId ? Number(mechanicId) : null, 
        serviceId: serviceId ? Number(serviceId) : null, 
        closedAt,
        status: status || "новая"
      },
    });
    
    console.log('Request created successfully:', request);
    res.json(request);
  } catch (error) {
    console.error('Error creating request:', error);
    res.status(400).json({ error: error.message });
  }
});

// ==================== ОБНОВЛЕНИЕ ЗАЯВКИ ====================
app.put("/requests/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { problem, mechanicId, serviceId, closedAt, status } = req.body;
    
    console.log('🔄 Обновление заявки:', {
      id,
      problem,
      mechanicId,
      serviceId,
      closedAt,
      status
    });
    
    const updateData = {};
    
    if (problem !== undefined) updateData.problem = problem;
    if (mechanicId !== undefined) {
      updateData.mechanicId = mechanicId === null ? null : Number(mechanicId);
    }
    if (serviceId !== undefined) {
      updateData.serviceId = serviceId === null ? null : Number(serviceId);
    }
    
    // Обработка closedAt - преобразуем null в undefined для Prisma
    if (closedAt !== undefined) {
      if (closedAt === null) {
        updateData.closedAt = null;
      } else if (closedAt) {
        updateData.closedAt = new Date(closedAt);
      }
    }
    
    if (status !== undefined) updateData.status = status;
    
    console.log('📦 Данные для обновления:', updateData);
    
    const request = await prisma.request.update({
      where: { id: Number(id) },
      data: updateData,
      include: {
        applicant: true,
        mechanic: true,
        transport: true,
        service: true
      }
    });
    
    console.log('✅ Заявка успешно обновлена:', {
      id: request.id,
      status: request.status,
      closedAt: request.closedAt
    });
    
    res.json(request);
  } catch (error) {
    console.error('❌ Ошибка обновления заявки:', error);
    res.status(400).json({ error: error.message });
  }
});

// ==================== ОТКЛОНЕНИЕ ЗАЯВКИ ====================
app.put("/requests/:id/reject", async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log('❌ Отклонение заявки:', id);
    
    const request = await prisma.request.update({
      where: { id: Number(id) },
      data: {
        status: "отклонена",
        closedAt: new Date()
      },
      include: {
        applicant: true,
        mechanic: true,
        transport: true,
        service: true
      }
    });
    
    console.log('✅ Заявка отклонена:', {
      id: request.id,
      status: request.status,
      closedAt: request.closedAt
    });
    
    res.json(request);
  } catch (error) {
    console.error('❌ Ошибка отклонения заявки:', error);
    res.status(400).json({ error: error.message });
  }
});

// ==================== ОБНОВЛЕНИЕ СТАТУСА ЗАЯВКИ ====================
app.put("/requests/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    console.log('🔄 Обновление статуса заявки:', { id, status });
    
    const updateData = { status };
    
    // Автоматически управляем closedAt в зависимости от статуса
    if (status === 'отклонена') {
      updateData.closedAt = new Date();
    } else if (status === 'новая') {
      updateData.closedAt = null;
    }
    
    const request = await prisma.request.update({
      where: { id: Number(id) },
      data: updateData,
      include: {
        applicant: true,
        mechanic: true,
        transport: true,
        service: true
      }
    });
    
    console.log('✅ Статус заявки обновлен:', {
      id: request.id,
      status: request.status,
      closedAt: request.closedAt
    });
    
    res.json(request);
  } catch (error) {
    console.error('❌ Ошибка обновления статуса заявки:', error);
    res.status(400).json({ error: error.message });
  }
});

// ==================== ТРАНСПОРТ ====================
app.get("/transports", async (req, res) => {
  try {
    const transports = await prisma.transport.findMany({ 
      include: { requests: true } 
    });
    console.log(`Returning ${transports.length} transports`);
    res.json(transports);
  } catch (error) {
    console.error('Error fetching transports:', error);
    res.status(400).json({ error: error.message });
  }
});

app.get("/transports/:id", async (req, res) => {
  const { id } = req.params;
  const transport = await prisma.transport.findUnique({
    where: { id: Number(id) },
    include: { requests: true },
  });
  res.json(transport);
});

// В методе создания транспорта:
app.post("/transports", async (req, res) => {
  try {
    const { type, serial, photo, model } = req.body;
    
    console.log('Creating transport with data:', {
      type, serial, model, 
      photo: photo ? `JSON with ${JSON.parse(photo).length} photos` : 'no photo'
    });
    
    const transport = await prisma.transport.create({
      data: { type, serial, photo, model },
    });
    
    console.log('Transport created successfully:', transport);
    res.json(transport);
  } catch (error) {
    console.error('Error creating transport:', error);
    res.status(400).json({ error: error.message });
  }
});

app.get("/requests/:id/invoice", async (req, res) => {
  try {
    const { id } = req.params;
    console.log('Генерация PDF чека для заявки:', id);
    
    const request = await prisma.request.findUnique({
      where: { id: parseInt(id) },
      include: {
        applicant: true,
        mechanic: true,
        transport: true,
        service: true
      }
    });

    if (!request) {
      console.log('Заявка не найдена для генерации PDF');
      return res.status(404).json({ error: 'Заявка не найдена' });
    }

    const doc = new PDFDocument({
      margins: {
        top: 50,
        bottom: 50,
        left: 50,
        right: 50
      }
    });
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="invoice-request-${request.id}.pdf"`);
    
    doc.pipe(res);

    // Генерация PDF...
    doc.fontSize(20)
       .text('ЧЕК НА РЕМОНТ', 50, 50, { align: 'center' });
    
    doc.fontSize(12)
       .text(`№${request.id}-${Date.now()}`, 50, 80, { align: 'center' });
    
    const currentDate = new Date().toLocaleDateString('ru-RU');
    doc.text(`Дата: ${currentDate}`, 50, 100, { align: 'center' });
    
    doc.moveDown(2);

    // Информация о клиенте
    doc.fontSize(14)
       .text('КЛИЕНТ:', 50, 150);
    
    doc.moveDown(0.5);
    
    doc.fontSize(10)
       .text(`Имя: ${request.applicant.name}`, 50, 170);
    doc.text(`Email: ${request.applicant.email}`, 50, 185);
    
    doc.moveDown(1);

    // Информация о транспорте
    doc.fontSize(14)
       .text('ТРАНСПОРТНОЕ СРЕДСТВО:', 50, 220);
    
    doc.moveDown(0.5);
    
    doc.fontSize(10)
       .text(`Тип: ${request.transport.type}`, 50, 240);
    doc.text(`Модель: ${request.transport.model}`, 50, 255);
    doc.text(`Серийный номер: ${request.transport.serial}`, 50, 270);
    
    doc.moveDown(1);

    // Сервисный центр
    if (request.service) {
      doc.fontSize(14)
         .text('СЕРВИСНЫЙ ЦЕНТР:', 50, 310);
      
      doc.moveDown(0.5);
      
      doc.fontSize(10)
         .text(`Адрес: ${request.service.address}`, 50, 330);
      doc.text(`Время работы: ${request.service.workTime}`, 50, 345);
      
      doc.moveDown(1);
    }

    // Описание проблем
    doc.fontSize(14)
       .text('ПЕРЕЧЕНЬ ПРОБЛЕМ:', 50, 390);
    
    doc.moveDown(0.5);
    
    // Разбиваем текст проблемы на строки
    const problemLines = request.problem.split('\n');
    let yPos = 410;
    
    problemLines.forEach((line) => {
      if (line.trim()) {
        doc.fontSize(10).text(`• ${line.trim()}`, 60, yPos);
        yPos += 15;
      }
    });
    
    doc.moveDown(1);

    // Детали заявки
    doc.fontSize(14)
       .text('ДЕТАЛИ ЗАЯВКИ:', 50, yPos + 10);
    
    doc.moveDown(0.5);
    
    doc.fontSize(10)
       .text(`Номер заявки: #${request.id}`, 50, yPos + 30);
    
    const submittedDate = request.submittedAt ? 
      new Date(request.submittedAt).toLocaleDateString('ru-RU') : 'Неизвестно';
    doc.text(`Дата создания: ${submittedDate}`, 50, yPos + 45);
    doc.text(`Статус: ${request.status}`, 50, yPos + 60);
    
    if (request.closedAt) {
      const closedDate = new Date(request.closedAt).toLocaleDateString('ru-RU');
      doc.text(`Дата закрытия: ${closedDate}`, 50, yPos + 75);
    }
    
    // Подписи
    const signatureY = yPos + 110;
    doc.fontSize(12)
       .text('ПОДПИСИ И ПЕЧАТИ:', 50, signatureY);
    
    doc.fontSize(10)
       .text('___________________', 50, signatureY + 20)
       .text('___________________', 300, signatureY + 20);
    
    doc.text(`${request.applicant.name}`, 50, signatureY + 35);
    
    if (request.service && request.service.address) {
      doc.text(`${request.service.address}`, 300, signatureY + 35);
    }
    
    doc.text('(Клиент)', 50, signatureY + 50)
       .text('(Сервисный центр)', 300, signatureY + 50);

    doc.moveTo(50, signatureY + 70)
       .lineTo(550, signatureY + 70)
       .stroke();

    doc.fontSize(10)
       .text('Примечания:', 50, signatureY + 85)
       .text('1. Работы выполнены в полном объеме.', 50, signatureY + 100)
       .text('2. Претензии по качеству работ не имеются.', 50, signatureY + 115);

    doc.end();
    
    console.log('✅ PDF чек успешно сгенерирован');

  } catch (error) {
    console.error('❌ Ошибка при генерации PDF чека:', error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера: ' + error.message });
  }
});

// ==================== МЕХАНИК ====================
app.get("/mechanics", async (req, res) => {
  const mechanics = await prisma.mechanic.findMany({
    include: { requests: true, service: true },
  });
  res.json(mechanics);
});

app.get("/mechanics/:id", async (req, res) => {
  const { id } = req.params;
  const mechanic = await prisma.mechanic.findUnique({
    where: { id: Number(id) },
    include: { requests: true, service: true },
  });
  res.json(mechanic);
});

app.post("/mechanics", async (req, res) => {
  try {
    const { name, role, photo, password, email, serviceId } = req.body;
    console.log('Creating mechanic with data:', {
      name, email, serviceId, photo: photo ? 'photo provided' : 'no photo'
    });
    
    const mechanic = await prisma.mechanic.create({
      data: { 
        name, 
        role: role || "mechanic", 
        photo, 
        password, 
        email, 
        serviceId: serviceId ? Number(serviceId) : null
      },
    });
    
    console.log('Mechanic created successfully:', mechanic);
    res.json(mechanic);
  } catch (error) {
    console.error('Error creating mechanic:', error);
    res.status(400).json({ error: error.message });
  }
});

// ==================== ОБНОВЛЕНИЕ МЕХАНИКА ====================
app.put("/mechanics/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, photo, password } = req.body;
    
    console.log('Updating mechanic:', { id, name, email, photo: photo ? 'photo provided' : 'no photo' });
    
    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    
    if (photo !== undefined) {
      updateData.photo = photo;
    }
    
    if (password && password.trim() !== '') {
      updateData.password = password;
    }
    
    const mechanic = await prisma.mechanic.update({
      where: { id: Number(id) },
      data: updateData,
    });
    
    console.log('Mechanic updated successfully:', mechanic);
    res.json(mechanic);
  } catch (error) {
    console.error('Error updating mechanic:', error);
    res.status(400).json({ error: error.message });
  }
});

// ==================== УДАЛЕНИЕ МЕХАНИКА ====================
app.delete("/mechanics/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    await prisma.request.updateMany({
      where: { mechanicId: Number(id) },
      data: { mechanicId: null },
    });
    
    await prisma.mechanic.delete({
      where: { id: Number(id) },
    });
    
    res.json({ message: "Mechanic deleted successfully" });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ==================== МЕНЕДЖЕР ====================
app.get("/managers", async (req, res) => {
  const managers = await prisma.manager.findMany({
    include: { service: true },
  });
  res.json(managers);
});

app.get("/managers/:id", async (req, res) => {
  const { id } = req.params;
  const manager = await prisma.manager.findUnique({
    where: { id: Number(id) },
    include: { service: true },
  });
  res.json(manager);
});

app.post("/managers", async (req, res) => {
  try {
    const { name, role, photo, password, email, serviceId } = req.body;
    const manager = await prisma.manager.create({
      data: { 
        name, 
        role: role || "manager", 
        photo, 
        password, 
        email, 
        serviceId 
      },
    });
    res.json(manager);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ==================== ОБНОВЛЕНИЕ МЕНЕДЖЕРА ====================
app.put("/managers/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, photo, password } = req.body;
    
    console.log('Updating manager:', { id, name, email, photo: photo ? 'photo provided' : 'no photo' });
    
    const updateData = { name, email };
    
    if (photo !== undefined) {
      updateData.photo = photo;
    }
    
    if (password && password.trim() !== '') {
      updateData.password = password;
    }
    
    const manager = await prisma.manager.update({
      where: { id: Number(id) },
      data: updateData,
    });
    
    console.log('Manager updated successfully:', manager);
    res.json(manager);
  } catch (error) {
    console.error('Error updating manager:', error);
    res.status(400).json({ error: error.message });
  }
});

// ==================== СЕРВИС ====================
app.get("/services", async (req, res) => {
  try {
    const services = await prisma.service.findMany({
      select: {
        id: true,
        address: true,
        workTime: true,
        manager: {
          select: {
            id: true,
            name: true
          }
        },
        mechanics: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
    
    console.log(`Returning ${services.length} services`);
    res.json(services);
  } catch (error) {
    console.error('Error fetching services:', error);
    res.status(400).json({ error: error.message });
  }
});

app.get("/services/:id", async (req, res) => {
  const { id } = req.params;
  const service = await prisma.service.findUnique({
    where: { id: Number(id) },
    include: { 
      manager: true, 
      mechanics: true, 
      requests: true 
    },
  });
  res.json(service);
});

app.post("/services", async (req, res) => {
  try {
    const { address, workTime } = req.body;
    const service = await prisma.service.create({ 
      data: { address, workTime } 
    });
    res.json(service);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ==================== ДОПОЛНИТЕЛЬНЫЕ ENDPOINT'Ы ====================

app.get("/services-with-details", async (req, res) => {
  try {
    const services = await prisma.service.findMany({
      include: { 
        manager: true,
        mechanics: true 
      },
    });
    res.json(services);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get("/services/available", async (req, res) => {
  try {
    const services = await prisma.service.findMany({
      select: {
        id: true,
        address: true,
        workTime: true,
        manager: {
          select: {
            id: true,
            name: true
          }
        },
        mechanics: {
          select: {
            id: true,
            name: true
          }
        }
      },
      where: {
        manager: { isNot: null },
        mechanics: { some: {} }
      }
    });
    
    console.log(`Returning ${services.length} available services`);
    res.json(services);
  } catch (error) {
    console.error('Error fetching available services:', error);
    res.status(400).json({ error: error.message });
  }
});

app.get("/services/debug", async (req, res) => {
  try {
    const allServices = await prisma.service.findMany();
    const servicesWithDetails = await prisma.service.findMany({
      include: { 
        manager: true,
        mechanics: true 
      }
    });
    
    res.json({
      allServicesCount: allServices.length,
      servicesWithDetailsCount: servicesWithDetails.length,
      allServices: allServices,
      servicesWithDetails: servicesWithDetails
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ==================== ПРОВЕРКА БАЗЫ ДАННЫХ ====================
app.get("/debug/database", async (req, res) => {
  try {
    const servicesCount = await prisma.service.count();
    const transportsCount = await prisma.transport.count();
    const requestsCount = await prisma.request.count();
    const applicantsCount = await prisma.applicant.count();
    const mechanicsCount = await prisma.mechanic.count();
    const managersCount = await prisma.manager.count();
    
    const recentRequests = await prisma.request.findMany({
      take: 5,
      orderBy: { id: 'desc' },
      include: { transport: true, service: true, applicant: true, mechanic: true }
    });
    
    res.json({
      counts: {
        services: servicesCount,
        transports: transportsCount,
        requests: requestsCount,
        applicants: applicantsCount,
        mechanics: mechanicsCount,
        managers: managersCount
      },
      recentRequests: recentRequests
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ==================== ТЕСТОВАЯ ЗАЯВКА ====================
app.post("/test/request", async (req, res) => {
  try {
    const { applicantId } = req.body;
    
    const transport = await prisma.transport.create({
      data: {
        type: "троллейбусы",
        serial: `TEST-${Date.now()}`,
        model: "Тестовая модель",
        photo: null
      }
    });
    
    const request = await prisma.request.create({
      data: {
        problem: "Тестовая проблема",
        transportId: transport.id,
        applicantId: applicantId,
        status: "новая",
        submittedAt: new Date()
      }
    });
    
    res.json({
      success: true,
      request: request,
      transport: transport
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ==================== ПРОВЕРКА ФОТО ====================
app.post("/test/photo", async (req, res) => {
  try {
    const { photo, testName } = req.body;
    console.log(`Тест фото ${testName}:`, {
      hasPhoto: !!photo,
      photoLength: photo ? photo.length : 0,
      first100Chars: photo ? photo.substring(0, 100) : 'none'
    });
    
    res.json({
      success: true,
      message: `Тест фото ${testName} получен`,
      photoInfo: {
        received: !!photo,
        length: photo ? photo.length : 0
      }
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ==================== ОБЩИЙ ENDPOINT ДЛЯ ОБНОВЛЕНИЯ ФОТО ====================
app.put("/update-photo/:type/:id", async (req, res) => {
  try {
    const { type, id } = req.params;
    const { photo } = req.body;
    
    console.log(`Updating photo for ${type} id ${id}:`, {
      photoLength: photo ? photo.length : 0
    });
    
    let result;
    
    switch (type) {
      case 'manager':
        result = await prisma.manager.update({
          where: { id: Number(id) },
          data: { photo },
        });
        break;
      case 'mechanic':
        result = await prisma.mechanic.update({
          where: { id: Number(id) },
          data: { photo },
        });
        break;
      case 'applicant':
        result = await prisma.applicant.update({
          where: { id: Number(id) },
          data: { photo },
        });
        break;
      default:
        return res.status(400).json({ error: 'Invalid type' });
    }
    
    res.json(result);
  } catch (error) {
    console.error(`Error updating photo for ${type}:`, error);
    res.status(400).json({ error: error.message });
  }
});

// ==================== ПОЛУЧЕНИЕ ДАННЫХ ПОЛЬЗОВАТЕЛЯ С ФОТО ====================
app.get("/user-data/:type/:id", async (req, res) => {
  try {
    const { type, id } = req.params;
    
    let user;
    switch (type) {
      case 'manager':
        user = await prisma.manager.findUnique({
          where: { id: Number(id) },
          select: { id: true, name: true, email: true, photo: true, serviceId: true }
        });
        break;
      case 'mechanic':
        user = await prisma.mechanic.findUnique({
          where: { id: Number(id) },
          select: { id: true, name: true, email: true, photo: true, serviceId: true }
        });
        break;
      case 'applicant':
        user = await prisma.applicant.findUnique({
          where: { id: Number(id) },
          select: { id: true, name: true, email: true, photo: true }
        });
        break;
      default:
        return res.status(400).json({ error: 'Invalid type' });
    }
    
    if (user) {
      res.json(user);
    } else {
      res.status(404).json({ error: 'User not found' });
    }
  } catch (error) {
    console.error(`Error fetching user data for ${type}:`, error);
    res.status(400).json({ error: error.message });
  }
});

// ==================== ЭНДПОИНТЫ ДЛЯ МЕХАНИКА ====================

// Получение заявок механика
app.get("/mechanic/requests/:mechanicId", async (req, res) => {
  try {
    const { mechanicId } = req.params;
    
    const requests = await prisma.request.findMany({
      where: { 
        mechanicId: Number(mechanicId),
        status: { not: "завершена" }
      },
      include: { 
        applicant: true, 
        mechanic: true, 
        transport: true, 
        service: true 
      },
      orderBy: { submittedAt: 'desc' }
    });
    
    console.log(`Returning ${requests.length} requests for mechanic ${mechanicId}`);
    res.json(requests);
  } catch (error) {
    console.error('Error fetching mechanic requests:', error);
    res.status(400).json({ error: error.message });
  }
});

// Завершение заявки
app.put("/mechanic/requests/:id/complete", async (req, res) => {
  try {
    const { id } = req.params;
    
    const request = await prisma.request.update({
      where: { id: Number(id) },
      data: {
        status: "завершена",
        closedAt: new Date()
      },
      include: {
        applicant: true,
        mechanic: true,
        transport: true,
        service: true
      }
    });
    
    console.log(`Request ${id} completed by mechanic`);
    res.json(request);
  } catch (error) {
    console.error('Error completing request:', error);
    res.status(400).json({ error: error.message });
  }
});

// Обновление статуса заявки механиком
app.put("/mechanic/requests/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    const request = await prisma.request.update({
      where: { id: Number(id) },
      data: { status },
      include: {
        applicant: true,
        mechanic: true,
        transport: true,
        service: true
      }
    });
    
    console.log(`Request ${id} status updated to: ${status}`);
    res.json(request);
  } catch (error) {
    console.error('Error updating request status:', error);
    res.status(400).json({ error: error.message });
  }
});

// Получение данных механика с фото
app.get("/mechanic/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    const mechanic = await prisma.mechanic.findUnique({
      where: { id: Number(id) },
      select: { 
        id: true, 
        name: true, 
        email: true, 
        photo: true, 
        serviceId: true 
      }
    });
    
    if (mechanic) {
      res.json(mechanic);
    } else {
      res.status(404).json({ error: 'Mechanic not found' });
    }
  } catch (error) {
    console.error('Error fetching mechanic data:', error);
    res.status(400).json({ error: error.message });
  }
});
// ==================== АДМИНИСТРАТИВНЫЕ ENDPOINTS ====================

// Удаление заявителя
app.delete("/applicants/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    // Сначала удаляем все заявки заявителя
    await prisma.request.deleteMany({
      where: { applicantId: Number(id) },
    });
    
    // Затем удаляем самого заявителя
    await prisma.applicant.delete({
      where: { id: Number(id) },
    });
    
    res.json({ message: "Applicant deleted successfully" });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Удаление сервиса
app.delete("/services/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    // Сначала обнуляем serviceId у всех связанных записей
    await prisma.request.updateMany({
      where: { serviceId: Number(id) },
      data: { serviceId: null },
    });
    
    // Обнуляем serviceId у механиков
    await prisma.mechanic.updateMany({
      where: { serviceId: Number(id) },
      data: { serviceId: null },
    });
    
    // Обнуляем serviceId у менеджеров
    await prisma.manager.updateMany({
      where: { serviceId: Number(id) },
      data: { serviceId: null },
    });
    
    // Затем удаляем сервис
    await prisma.service.delete({
      where: { id: Number(id) },
    });
    
    res.json({ message: "Service deleted successfully" });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Удаление менеджера
app.delete("/managers/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    // Обнуляем serviceId у связанного сервиса
    await prisma.service.updateMany({
      where: { manager: { id: Number(id) } },
      data: { managerId: null },
    });
    
    // Удаляем менеджера
    await prisma.manager.delete({
      where: { id: Number(id) },
    });
    
    res.json({ message: "Manager deleted successfully" });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Обновление менеджера (с возможностью изменения сервиса)
app.put("/managers/:id/update", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, password, serviceId } = req.body;
    
    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    if (password !== undefined && password.trim() !== '') {
      updateData.password = password;
    }
    if (serviceId !== undefined) {
      updateData.serviceId = serviceId === null ? null : Number(serviceId);
    }
    
    const manager = await prisma.manager.update({
      where: { id: Number(id) },
      data: updateData,
    });
    
    res.json(manager);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Обновление механика (с возможностью изменения сервиса)
app.put("/mechanics/:id/update", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, password, serviceId } = req.body;
    
    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    if (password !== undefined && password.trim() !== '') {
      updateData.password = password;
    }
    if (serviceId !== undefined) {
      updateData.serviceId = Number(serviceId);
    }
    
    const mechanic = await prisma.mechanic.update({
      where: { id: Number(id) },
      data: updateData,
    });
    
    res.json(mechanic);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Обновление сервиса
app.put("/services/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { address, workTime } = req.body;
    
    const service = await prisma.service.update({
      where: { id: Number(id) },
      data: { address, workTime },
    });
    
    res.json(service);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Получение всех данных для администратора
app.get("/admin/all-data", async (req, res) => {
  try {
    const [applicants, managers, mechanics, services, requests, transports] = await Promise.all([
      prisma.applicant.findMany({ include: { requests: true } }),
      prisma.manager.findMany({ include: { service: true } }),
      prisma.mechanic.findMany({ include: { service: true, requests: true } }),
      prisma.service.findMany({ include: { manager: true, mechanics: true, requests: true } }),
      prisma.request.findMany({ 
        include: { 
          applicant: true, 
          mechanic: true, 
          transport: true, 
          service: true 
        } 
      }),
      prisma.transport.findMany({ include: { requests: true } }),
    ]);
    
    res.json({
      applicants,
      managers,
      mechanics,
      services,
      requests,
      transports,
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ==================== АДМИНИСТРАТИВНЫЕ ENDPOINTS ====================

// Удаление заявителя (добавьте этот эндпоинт)
app.delete("/applicants/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log(`Deleting applicant with ID: ${id}`);
    
    // Сначала проверяем, есть ли заявки у этого заявителя
    const applicantRequests = await prisma.request.findMany({
      where: { applicantId: Number(id) },
    });
    
    if (applicantRequests.length > 0) {
      return res.status(400).json({ 
        error: "Cannot delete applicant with existing requests. Delete requests first." 
      });
    }
    
    // Удаляем заявителя
    await prisma.applicant.delete({
      where: { id: Number(id) },
    });
    
    res.json({ message: "Applicant deleted successfully" });
  } catch (error) {
    console.error('Error deleting applicant:', error);
    res.status(400).json({ error: error.message });
  }
});

// Удаление сервиса (добавьте этот эндпоинт)
app.delete("/services/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log(`Deleting service with ID: ${id}`);
    
    // Проверяем, есть ли связанные менеджеры
    const serviceManagers = await prisma.manager.findMany({
      where: { serviceId: Number(id) },
    });
    
    if (serviceManagers.length > 0) {
      return res.status(400).json({ 
        error: "Cannot delete service with assigned managers. Reassign managers first." 
      });
    }
    
    // Проверяем, есть ли связанные механики
    const serviceMechanics = await prisma.mechanic.findMany({
      where: { serviceId: Number(id) },
    });
    
    if (serviceMechanics.length > 0) {
      return res.status(400).json({ 
        error: "Cannot delete service with assigned mechanics. Reassign mechanics first." 
      });
    }
    
    // Проверяем, есть ли связанные заявки
    const serviceRequests = await prisma.request.findMany({
      where: { serviceId: Number(id) },
    });
    
    if (serviceRequests.length > 0) {
      return res.status(400).json({ 
        error: "Cannot delete service with assigned requests. Reassign requests first." 
      });
    }
    
    // Удаляем сервис
    await prisma.service.delete({
      where: { id: Number(id) },
    });
    
    res.json({ message: "Service deleted successfully" });
  } catch (error) {
    console.error('Error deleting service:', error);
    res.status(400).json({ error: error.message });
  }
});

// Удаление менеджера (добавьте этот эндпоинт)
app.delete("/managers/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log(`Deleting manager with ID: ${id}`);
    
    // Проверяем, есть ли связанный сервис
    const manager = await prisma.manager.findUnique({
      where: { id: Number(id) },
      include: { service: true }
    });
    
    if (manager && manager.service) {
      // Убираем менеджера из сервиса
      await prisma.service.update({
        where: { id: manager.serviceId },
        data: { managerId: null }
      });
    }
    
    // Удаляем менеджера
    await prisma.manager.delete({
      where: { id: Number(id) },
    });
    
    res.json({ message: "Manager deleted successfully" });
  } catch (error) {
    console.error('Error deleting manager:', error);
    res.status(400).json({ error: error.message });
  }
});

// Обновление менеджера (улучшенная версия)
app.put("/managers/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, photo, password, serviceId } = req.body;
    
    console.log('Updating manager:', { 
      id, 
      name, 
      email, 
      serviceId,
      photo: photo ? 'photo provided' : 'no photo' 
    });
    
    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    
    if (photo !== undefined) {
      updateData.photo = photo;
    }
    
    if (password && password.trim() !== '') {
      updateData.password = password;
    }
    
    if (serviceId !== undefined) {
      updateData.serviceId = serviceId === null ? null : Number(serviceId);
    }
    
    const manager = await prisma.manager.update({
      where: { id: Number(id) },
      data: updateData,
    });
    
    console.log('Manager updated successfully:', manager);
    res.json(manager);
  } catch (error) {
    console.error('Error updating manager:', error);
    res.status(400).json({ error: error.message });
  }
});

// Обновление сервиса (добавьте этот эндпоинт)
app.put("/services/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { address, workTime } = req.body;
    
    console.log('Updating service:', { id, address, workTime });
    
    if (!address || address.trim() === '') {
      return res.status(400).json({ error: "Address is required" });
    }
    
    const service = await prisma.service.update({
      where: { id: Number(id) },
      data: { 
        address: address.trim(),
        workTime: workTime ? workTime.trim() : null 
      },
    });
    
    console.log('Service updated successfully:', service);
    res.json(service);
  } catch (error) {
    console.error('Error updating service:', error);
    res.status(400).json({ error: error.message });
  }
});

// ==================== ИСПРАВЛЕННЫЕ ЭНДПОИНТЫ ДЛЯ АДМИНА ====================

// Удаление сервиса (исправленная версия)
app.delete("/services/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log(`Deleting service with ID: ${id}`);
    
    // Проверяем, есть ли связанные менеджеры
    const serviceManagers = await prisma.manager.findMany({
      where: { serviceId: Number(id) },
    });
    
    // Проверяем, есть ли связанные механики
    const serviceMechanics = await prisma.mechanic.findMany({
      where: { serviceId: Number(id) },
    });
    
    // Проверяем, есть ли связанные заявки
    const serviceRequests = await prisma.request.findMany({
      where: { serviceId: Number(id) },
    });
    
    // Если есть связанные данные, не удаляем
    if (serviceManagers.length > 0 || serviceMechanics.length > 0 || serviceRequests.length > 0) {
      return res.status(400).json({ 
        error: "Cannot delete service with assigned managers, mechanics or requests. Reassign them first." 
      });
    }
    
    // Удаляем сервис
    await prisma.service.delete({
      where: { id: Number(id) },
    });
    
    res.json({ message: "Service deleted successfully" });
  } catch (error) {
    console.error('Error deleting service:', error);
    res.status(400).json({ error: error.message });
  }
});

// Обновление сервиса (исправленная версия)
app.put("/services/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { address, workTime } = req.body;
    
    console.log('Updating service:', { id, address, workTime });
    
    if (!address || address.trim() === '') {
      return res.status(400).json({ error: "Address is required" });
    }
    
    const service = await prisma.service.update({
      where: { id: Number(id) },
      data: { 
        address: address.trim(),
        workTime: workTime ? workTime.trim() : "" 
      },
    });
    
    console.log('Service updated successfully:', service);
    res.json(service);
  } catch (error) {
    console.error('Error updating service:', error);
    res.status(400).json({ error: error.message });
  }
});

// Создание менеджера (исправленная версия)
app.post("/managers", async (req, res) => {
  try {
    const { name, email, password, serviceId, photo } = req.body;
    
    console.log('Creating manager with data:', {
      name, email, serviceId, photo: photo ? 'photo provided' : 'no photo'
    });
    
    const managerData = {
      name,
      email,
      password,
      role: "manager",
      photo: photo || null,
    };
    
    // Добавляем serviceId только если он указан и не пустой
    if (serviceId !== undefined && serviceId !== null && serviceId !== "") {
      managerData.serviceId = Number(serviceId);
    }
    
    const manager = await prisma.manager.create({
      data: managerData,
    });
    
    console.log('Manager created successfully:', manager);
    res.json(manager);
  } catch (error) {
    console.error('Error creating manager:', error);
    res.status(400).json({ error: error.message });
  }
});

// Создание механика (исправленная версия)
app.post("/mechanics", async (req, res) => {
  try {
    const { name, email, password, serviceId, photo } = req.body;
    
    console.log('Creating mechanic with data:', {
      name, email, serviceId, photo: photo ? 'photo provided' : 'no photo'
    });
    
    const mechanicData = {
      name,
      email,
      password,
      role: "mechanic",
      photo: photo || null,
    };
    
    // ВАЖНО: serviceId обязателен для механика согласно схеме
    if (serviceId !== undefined && serviceId !== null && serviceId !== "") {
      mechanicData.serviceId = Number(serviceId);
    } else {
      // Если serviceId не указан, создаем временный сервис или используем существующий
      // Найдем первый доступный сервис
      const firstService = await prisma.service.findFirst();
      if (firstService) {
        mechanicData.serviceId = firstService.id;
      } else {
        // Если нет сервисов, создаем новый
        const newService = await prisma.service.create({
          data: {
            address: "Автосервис по умолчанию",
            workTime: "09:00-18:00"
          }
        });
        mechanicData.serviceId = newService.id;
      }
    }
    
    const mechanic = await prisma.mechanic.create({
      data: mechanicData,
    });
    
    console.log('Mechanic created successfully:', mechanic);
    res.json(mechanic);
  } catch (error) {
    console.error('Error creating mechanic:', error);
    res.status(400).json({ error: error.message });
  }
});

// Обновление менеджера с serviceId
app.put("/managers/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, password, serviceId, photo } = req.body;
    
    console.log('Updating manager with serviceId:', { 
      id, 
      name, 
      email, 
      serviceId,
      photo: photo ? 'photo provided' : 'no photo' 
    });
    
    const updateData = {};
    
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    if (photo !== undefined) updateData.photo = photo;
    
    if (password && password.trim() !== '') {
      updateData.password = password;
    }
    
    if (serviceId !== undefined) {
      if (serviceId === null || serviceId === "" || serviceId === "null") {
        updateData.serviceId = null;
      } else {
        updateData.serviceId = Number(serviceId);
      }
    }
    
    const manager = await prisma.manager.update({
      where: { id: Number(id) },
      data: updateData,
    });
    
    console.log('Manager updated successfully:', manager);
    res.json(manager);
  } catch (error) {
    console.error('Error updating manager:', error);
    res.status(400).json({ error: error.message });
  }
});

// Обновление механика с serviceId
app.put("/mechanics/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, password, serviceId, photo } = req.body;
    
    console.log('Updating mechanic with serviceId:', { 
      id, 
      name, 
      email, 
      serviceId,
      photo: photo ? 'photo provided' : 'no photo' 
    });
    
    const updateData = {};
    
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    if (photo !== undefined) updateData.photo = photo;
    
    if (password && password.trim() !== '') {
      updateData.password = password;
    }
    
    if (serviceId !== undefined) {
      if (serviceId === null || serviceId === "" || serviceId === "null") {
        return res.status(400).json({ error: "ServiceId is required for mechanic" });
      }
      updateData.serviceId = Number(serviceId);
    }
    
    const mechanic = await prisma.mechanic.update({
      where: { id: Number(id) },
      data: updateData,
    });
    
    console.log('Mechanic updated successfully:', mechanic);
    res.json(mechanic);
  } catch (error) {
    console.error('Error updating mechanic:', error);
    res.status(400).json({ error: error.message });
  }
});

// Удаление менеджера (исправленная версия)
app.delete("/managers/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log(`Deleting manager with ID: ${id}`);
    
    // Находим менеджера
    const manager = await prisma.manager.findUnique({
      where: { id: Number(id) },
    });
    
    if (!manager) {
      return res.status(404).json({ error: "Manager not found" });
    }
    
    // Если у менеджера есть сервис, обнуляем managerId в сервисе
    if (manager.serviceId) {
      await prisma.service.update({
        where: { id: manager.serviceId },
        data: { managerId: null }
      });
    }
    
    // Удаляем менеджера
    await prisma.manager.delete({
      where: { id: Number(id) },
    });
    
    res.json({ message: "Manager deleted successfully" });
  } catch (error) {
    console.error('Error deleting manager:', error);
    res.status(400).json({ error: error.message });
  }
});

// Получение всех сервисов для выпадающего списка
app.get("/services/all", async (req, res) => {
  try {
    const services = await prisma.service.findMany({
      select: {
        id: true,
        address: true,
        workTime: true
      },
      orderBy: {
        address: 'asc'
      }
    });
    
    console.log(`Returning ${services.length} services for dropdown`);
    res.json(services);
  } catch (error) {
    console.error('Error fetching services for dropdown:', error);
    res.status(400).json({ error: error.message });
  }
});

// ==================== ИСПРАВЛЕННЫЕ ЭНДПОИНТЫ ====================

// Создание механика с исправленной логикой
app.post("/mechanics", async (req, res) => {
  try {
    const { name, email, password, serviceId, photo } = req.body;
    
    console.log('Creating mechanic with data:', {
      name, email, serviceId, photo: photo ? 'photo provided' : 'no photo'
    });
    
    // ВАЖНО: Если serviceId не указан, создаем дефолтный сервис или используем существующий
    let finalServiceId = null;
    
    if (serviceId !== undefined && serviceId !== null && serviceId !== "") {
      finalServiceId = Number(serviceId);
    } else {
      // Находим первый доступный сервис
      const firstService = await prisma.service.findFirst();
      if (firstService) {
        finalServiceId = firstService.id;
        console.log('Using existing service for mechanic:', firstService.id);
      } else {
        // Если нет сервисов, создаем новый
        const newService = await prisma.service.create({
          data: {
            address: "Автосервис по умолчанию",
            workTime: "09:00-18:00"
          }
        });
        finalServiceId = newService.id;
        console.log('Created default service for mechanic:', newService.id);
      }
    }
    
    const mechanic = await prisma.mechanic.create({
      data: { 
        name, 
        role: "mechanic", 
        photo: photo || null, 
        password, 
        email, 
        serviceId: finalServiceId
      },
    });
    
    console.log('Mechanic created successfully:', mechanic);
    res.json(mechanic);
  } catch (error) {
    console.error('Error creating mechanic:', error);
    res.status(400).json({ error: error.message });
  }
});

// Создание менеджера с исправленной логикой
app.post("/managers", async (req, res) => {
  try {
    const { name, email, password, serviceId, photo } = req.body;
    
    console.log('Creating manager with data:', {
      name, email, serviceId, photo: photo ? 'photo provided' : 'no photo'
    });
    
    const managerData = {
      name,
      email,
      password,
      role: "manager",
      photo: photo || null,
    };
    
    // serviceId для менеджера может быть null
    if (serviceId !== undefined && serviceId !== null && serviceId !== "") {
      managerData.serviceId = Number(serviceId);
    }
    
    const manager = await prisma.manager.create({
      data: managerData,
    });
    
    console.log('Manager created successfully:', manager);
    res.json(manager);
  } catch (error) {
    console.error('Error creating manager:', error);
    res.status(400).json({ error: error.message });
  }
});

// Удаление сервиса (упрощенная версия)
app.delete("/services/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log(`Deleting service with ID: ${id}`);
    
    // Не позволяем удалять сервисы, у которых есть связанные данные
    const service = await prisma.service.findUnique({
      where: { id: Number(id) },
      include: {
        manager: true,
        mechanics: true,
        requests: true
      }
    });
    
    if (!service) {
      return res.status(404).json({ error: "Service not found" });
    }
    
    // Проверяем, есть ли связанные данные
    if (service.manager || service.mechanics.length > 0 || service.requests.length > 0) {
      let errorMessage = "Cannot delete service because it has:";
      if (service.manager) errorMessage += " assigned manager,";
      if (service.mechanics.length > 0) errorMessage += " assigned mechanics,";
      if (service.requests.length > 0) errorMessage += " assigned requests,";
      
      errorMessage = errorMessage.slice(0, -1); // Убираем последнюю запятую
      return res.status(400).json({ error: errorMessage });
    }
    
    // Удаляем сервис
    await prisma.service.delete({
      where: { id: Number(id) },
    });
    
    res.json({ message: "Service deleted successfully" });
  } catch (error) {
    console.error('Error deleting service:', error);
    res.status(400).json({ error: error.message });
  }
});

// Обновление сервиса
app.put("/services/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { address, workTime } = req.body;
    
    console.log('Updating service:', { id, address, workTime });
    
    if (!address || address.trim() === '') {
      return res.status(400).json({ error: "Address is required" });
    }
    
    const service = await prisma.service.update({
      where: { id: Number(id) },
      data: { 
        address: address.trim(),
        workTime: workTime ? workTime.trim() : "" 
      },
    });
    
    console.log('Service updated successfully:', service);
    res.json(service);
  } catch (error) {
    console.error('Error updating service:', error);
    res.status(400).json({ error: error.message });
  }
});

// Удаление менеджера
app.delete("/managers/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log(`Deleting manager with ID: ${id}`);
    
    // Находим менеджера
    const manager = await prisma.manager.findUnique({
      where: { id: Number(id) },
    });
    
    if (!manager) {
      return res.status(404).json({ error: "Manager not found" });
    }
    
    // Удаляем менеджера
    await prisma.manager.delete({
      where: { id: Number(id) },
    });
    
    res.json({ message: "Manager deleted successfully" });
  } catch (error) {
    console.error('Error deleting manager:', error);
    res.status(400).json({ error: error.message });
  }
});

// Обновление менеджера
app.put("/managers/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, password, serviceId, photo } = req.body;
    
    console.log('Updating manager:', { 
      id, 
      name, 
      email, 
      serviceId,
      photo: photo ? 'photo provided' : 'no photo' 
    });
    
    const updateData = {};
    
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    if (photo !== undefined) updateData.photo = photo;
    
    if (password && password.trim() !== '') {
      updateData.password = password;
    }
    
    if (serviceId !== undefined) {
      if (serviceId === null || serviceId === "" || serviceId === "null") {
        updateData.serviceId = null;
      } else {
        updateData.serviceId = Number(serviceId);
      }
    }
    
    const manager = await prisma.manager.update({
      where: { id: Number(id) },
      data: updateData,
    });
    
    console.log('Manager updated successfully:', manager);
    res.json(manager);
  } catch (error) {
    console.error('Error updating manager:', error);
    res.status(400).json({ error: error.message });
  }
});

// Обновление механика
app.put("/mechanics/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, password, serviceId, photo } = req.body;
    
    console.log('Updating mechanic:', { 
      id, 
      name, 
      email, 
      serviceId,
      photo: photo ? 'photo provided' : 'no photo' 
    });
    
    const updateData = {};
    
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    if (photo !== undefined) updateData.photo = photo;
    
    if (password && password.trim() !== '') {
      updateData.password = password;
    }
    
    // serviceId для механика обязателен
    if (serviceId !== undefined && serviceId !== null && serviceId !== "") {
      updateData.serviceId = Number(serviceId);
    }
    
    const mechanic = await prisma.mechanic.update({
      where: { id: Number(id) },
      data: updateData,
    });
    
    console.log('Mechanic updated successfully:', mechanic);
    res.json(mechanic);
  } catch (error) {
    console.error('Error updating mechanic:', error);
    res.status(400).json({ error: error.message });
  }
});

// Получение всех сервисов для выпадающего списка
app.get("/services/all", async (req, res) => {
  try {
    const services = await prisma.service.findMany({
      select: {
        id: true,
        address: true,
        workTime: true
      },
      orderBy: {
        address: 'asc'
      }
    });
    
    console.log(`Returning ${services.length} services for dropdown`);
    res.json(services);
  } catch (error) {
    console.error('Error fetching services for dropdown:', error);
    res.status(400).json({ error: error.message });
  }
});

// В файле сервера (например, server.js)
app.delete("/services/:id/cascade", async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log(`Каскадное удаление сервиса ID: ${id}`);
    
    // 1. Находим сервис
    const service = await prisma.service.findUnique({
      where: { id: Number(id) },
      include: {
        requests: true,
        mechanics: true,
        manager: true
      }
    });
    
    if (!service) {
      return res.status(404).json({ error: "Service not found" });
    }
    
    // 2. Удаляем все заявки этого сервиса
    for (const request of service.requests) {
      await prisma.request.delete({
        where: { id: request.id }
      });
    }
    
    // 3. Удаляем всех механиков этого сервиса
    for (const mechanic of service.mechanics) {
      await prisma.mechanic.delete({
        where: { id: mechanic.id }
      });
    }
    
    // 4. Удаляем менеджера этого сервиса (если есть)
    if (service.manager) {
      await prisma.manager.delete({
        where: { id: service.manager.id }
      });
    }
    
    // 5. Удаляем сам сервис
    await prisma.service.delete({
      where: { id: Number(id) }
    });
    
    res.json({ 
      message: "Service and all related data deleted successfully",
      deleted: {
        serviceId: service.id,
        address: service.address,
        requests: service.requests.length,
        mechanics: service.mechanics.length,
        manager: service.manager ? 1 : 0
      }
    });
    
  } catch (error) {
    console.error('Error in cascade delete:', error);
    res.status(400).json({ error: error.message });
  }
});

// Пример для Express.js на сервере
app.put('/api/requests/:id/temporary-reject', async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason, status } = req.body;
    
    // Обновляем заявку в базе данных
    const result = await db.query(
      'UPDATE requests SET status = $1, rejection_reason = $2 WHERE id = $3 RETURNING *',
      [status, rejectionReason, id]
    );
    
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Нужно добавить на сервере для получения статистики
app.get("/statistics/monthly-requests", async (req, res) => {
  try {
    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    
    const requests = await prisma.request.findMany({
      where: {
        submittedAt: {
          gte: sixMonthsAgo,
        },
      },
      select: {
        submittedAt: true,
      },
    });
    
    const monthlyStats = {};
    for (let i = 5; i >= 0; i--) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = `${month.getMonth() + 1}.${month.getFullYear()}`;
      monthlyStats[monthKey] = 0;
    }
    
    requests.forEach(request => {
      const monthKey = `${request.submittedAt.getMonth() + 1}.${request.submittedAt.getFullYear()}`;
      if (monthlyStats[monthKey] !== undefined) {
        monthlyStats[monthKey]++;
      }
    });
    
    res.json(monthlyStats);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ==================== ВРЕМЕННОЕ ОТКЛОНЕНИЕ ЗАЯВКИ ====================
app.put("/requests/:id/temporary-reject", async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body;
    
    console.log('🔄 Временное отклонение заявки:', {
      id,
      rejectionReason
    });
    
    // Проверяем, есть ли заявка
    const existingRequest = await prisma.request.findUnique({
      where: { id: Number(id) }
    });
    
    if (!existingRequest) {
      return res.status(404).json({ error: "Заявка не найдена" });
    }
    
    const request = await prisma.request.update({
      where: { id: Number(id) },
      data: {
        status: "временно отклонена",
        rejectionReason: rejectionReason || null,
        closedAt: null // При временном отклонении не закрываем заявку
      },
      include: {
        applicant: true,
        mechanic: true,
        transport: true,
        service: true
      }
    });
    
    console.log('✅ Заявка временно отклонена:', {
      id: request.id,
      status: request.status,
      rejectionReason: request.rejectionReason
    });
    
    res.json(request);
  } catch (error) {
    console.error('❌ Ошибка временного отклонения заявки:', error);
    res.status(400).json({ error: error.message });
  }
});

// ==================== СНЯТИЕ ВРЕМЕННОГО ОТКЛОНЕНИЯ ====================
app.put("/requests/:id/resume", async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log('🔄 Снятие временного отклонения заявки:', id);
    
    const request = await prisma.request.update({
      where: { id: Number(id) },
      data: {
        status: "новая",
        rejectionReason: null,
        closedAt: null
      },
      include: {
        applicant: true,
        mechanic: true,
        transport: true,
        service: true
      }
    });
    
    console.log('✅ Заявка восстановлена:', {
      id: request.id,
      status: request.status
    });
    
    res.json(request);
  } catch (error) {
    console.error('❌ Ошибка восстановления заявки:', error);
    res.status(400).json({ error: error.message });
  }
});

// -------------------- ГЕНЕРАЦИЯ ЧЕКА PDF --------------------
app.get('/api/requests/:id/receipt', async (req, res) => {
  try {
    const { id } = req.params;
    console.log('Генерация PDF чека', { requestId: id });
    
    // Получаем данные заявки с связанными сущностями
    const request = await prisma.request.findUnique({
      where: { id: parseInt(id) },
      include: {
        applicant: true,
        transport: true,
        mechanic: {
          include: {
            service: true
          }
        },
        service: {
          include: {
            manager: true
          }
        }
      }
    });

    if (!request) {
      console.log('Заявка не найдена для генерации чека', { requestId: id });
      return res.status(404).json({ error: 'Заявка не найдена' });
    }

    // Проверяем, что заявка закрыта (имеет время закрытия)
    if (!request.closedAt) {
      console.log('Попытка генерации чека для незакрытой заявки', { requestId: id });
      return res.status(400).json({ error: 'Нельзя сгенерировать чек для незакрытой заявки' });
    }

    // Проверяем статус заявки
    if (request.status !== 'завершена') {
      console.log('Попытка генерации чека для незавершенной заявки', { 
        requestId: id, 
        status: request.status 
      });
      return res.status(400).json({ 
        error: 'Чек можно сгенерировать только для завершенных заявок' 
      });
    }

    // Создаем PDF документ
    const doc = new PDFDocument({
      size: 'A4',
      margins: {
        top: 50,
        bottom: 50,
        left: 50,
        right: 50
      }
    });
    
    // Устанавливаем заголовки для скачивания файла
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="receipt-${request.id}.pdf"`);
    
    // Конвейер для отправки PDF
    doc.pipe(res);

    // Используем динамический import для fs и path
    let pathModule, fsModule;
    try {
      // В ES модулях используем import()
      pathModule = await import('path');
      fsModule = await import('fs/promises');
    } catch (importError) {
      console.error('Ошибка импорта модулей', { error: importError.message });
      return res.status(500).json({ 
        error: 'Ошибка загрузки необходимых модулей' 
      });
    }

    // Загружаем шрифт Arial для поддержки кириллицы
    const fontsPath = pathModule.default.join(process.cwd(), 'fonts', 'arial.ttf');
    const fontsPathBold = pathModule.default.join(process.cwd(), 'fonts', 'arialbd.ttf'); // жирный, если есть
    
    try {
      // Регистрируем шрифт
      doc.registerFont('Arial', fontsPath);
      
      // Если есть жирный шрифт, регистрируем его
      try {
        // Проверяем существование файла
        await fsModule.default.access(fontsPathBold);
        doc.registerFont('ArialBold', fontsPathBold);
      } catch (e) {
        console.log('Жирный шрифт Arial не найден, будет использован обычный', { requestId: id });
      }
      
      // Устанавливаем Arial как основной шрифт
      doc.font('Arial');
    } catch (fontError) {
      console.error('Ошибка загрузки шрифта Arial', { 
        error: fontError.message,
        path: fontsPath,
        requestId: id 
      });
      return res.status(500).json({ 
        error: 'Ошибка загрузки шрифта. Убедитесь, что файл arial.ttf находится в папке fonts' 
      });
    }

    // Рассчитываем время выполнения работы
    const submittedAt = new Date(request.submittedAt);
    const closedAt = new Date(request.closedAt);
    const workDurationMs = closedAt - submittedAt;
    
    // Преобразуем время в читаемый формат
    const formatDuration = (ms) => {
      const hours = Math.floor(ms / (1000 * 60 * 60));
      const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
      const days = Math.floor(hours / 24);
      const remainingHours = hours % 24;
      
      if (days > 0) {
        return `${days} дн. ${remainingHours} ч. ${minutes} мин.`;
      }
      return `${hours} ч. ${minutes} мин.`;
    };

    const workDuration = formatDuration(workDurationMs);

    // ШАПКА ДОКУМЕНТА
    doc.fontSize(24)
       .text('ЧЕК О ВЫПОЛНЕНИИ РАБОТ', { align: 'center' })
       .moveDown(0.5);
    
    doc.fontSize(14)
       .text(`№ ${request.id}`, { align: 'center' })
       .moveDown(0.5);
    
    const receiptDate = new Date().toLocaleDateString('ru-RU');
    doc.fontSize(12)
       .text(`Дата формирования чека: ${receiptDate}`, { align: 'center' })
       .moveDown(1);

    // Разделительная линия
    doc.moveTo(50, doc.y)
       .lineTo(550, doc.y)
       .stroke()
       .moveDown(1);

    // ИНФОРМАЦИЯ О ЗАЯВКЕ
    doc.fontSize(16)
       .text('ИНФОРМАЦИЯ О ЗАЯВКЕ:', { underline: true })
       .moveDown(0.5);
    
    doc.fontSize(12)
       .text(`Номер заявки: ${request.id}`)
       .text(`Проблема: ${request.problem}`)
       .text(`Статус: ${request.status}`);
    
    const formattedSubmittedAt = submittedAt.toLocaleDateString('ru-RU') + ' ' + submittedAt.toLocaleTimeString('ru-RU');
    const formattedClosedAt = closedAt.toLocaleDateString('ru-RU') + ' ' + closedAt.toLocaleTimeString('ru-RU');
    
    doc.text(`Дата создания: ${formattedSubmittedAt}`)
       .text(`Дата закрытия: ${formattedClosedAt}`)
       .text(`Время выполнения работ: ${workDuration}`)
       .moveDown(1);

    // Разделительная линия
    doc.moveTo(50, doc.y)
       .lineTo(550, doc.y)
       .stroke()
       .moveDown(1);

    // ДАННЫЕ МЕХАНИКА
    doc.fontSize(16)
       .text('ДАННЫЕ МЕХАНИКА:', { underline: true })
       .moveDown(0.5);
    
    if (request.mechanic) {
      doc.fontSize(12)
         .text(`ФИО: ${request.mechanic.name}`)
         .text(`Должность: ${request.mechanic.role}`)
         .text(`Email: ${request.mechanic.email}`);
    } else {
      doc.fontSize(12)
         .text('Механик не назначен', { color: 'red' });
    }
    doc.moveDown(1);

    // ДАННЫЕ СЕРВИСА
    doc.fontSize(16)
       .text('ДАННЫЕ СЕРВИСА:', { underline: true })
       .moveDown(0.5);
    
    if (request.service) {
      doc.fontSize(12)
         .text(`Адрес сервиса: ${request.service.address}`)
         .text(`Время работы: ${request.service.workTime}`);
      
      if (request.service.manager) {
        doc.text(`Менеджер сервиса: ${request.service.manager.name}`)
           .text(`Email менеджера: ${request.service.manager.email}`);
      }
    } else {
      doc.fontSize(12)
         .text('Сервис не назначен', { color: 'red' });
    }
    doc.moveDown(1);

    // ВРЕМЯ РАБОТЫ СЕРВИСА
    doc.fontSize(16)
       .text('ВРЕМЯ РАБОТЫ СЕРВИСА:', { underline: true })
       .moveDown(0.5);
    
    if (request.service) {
      doc.fontSize(12)
         .text(`График работы: ${request.service.workTime}`)
         .text(`Выполнение заявки заняло: ${workDuration}`);
    } else {
      doc.fontSize(12)
         .text('Информация о времени работы недоступна', { color: 'red' });
    }
    doc.moveDown(1);

    // ЧТО БЫЛО ИСПРАВЛЕНО
    doc.fontSize(16)
       .text('ВЫПОЛНЕННЫЕ РАБОТЫ:', { underline: true })
       .moveDown(0.5);
    
    doc.fontSize(12)
       .text(`Описание проблемы: ${request.problem}`)
       .moveDown(0.5);
    
    if (request.status === 'завершена') {
      doc.text('Выполненные работы:')
         .text('✓ Диагностика неисправности')
         .text(`✓ Устранение проблемы: ${request.problem}`)
         .text('✓ Проверка работоспособности транспорта')
         .text('✓ Оформление документации');
    } else if (request.status === 'отклонена') {
      doc.text(`Причина отклонения: ${request.rejectionReason || 'Причина не указана'}`);
    }
    doc.moveDown(1);

    // ИНФОРМАЦИЯ О ТРАНСПОРТЕ
    doc.fontSize(16)
       .text('ИНФОРМАЦИЯ О ТРАНСПОРТЕ:', { underline: true })
       .moveDown(0.5);
    
    doc.fontSize(12)
       .text(`Тип транспорта: ${request.transport.type}`)
       .text(`Модель: ${request.transport.model}`)
       .text(`Серийный номер: ${request.transport.serial}`)
       .moveDown(1);

    // ИНФОРМАЦИЯ О ЗАЯВИТЕЛЕ
    doc.fontSize(16)
       .text('ИНФОРМАЦИЯ О ЗАЯВИТЕЛЕ:', { underline: true })
       .moveDown(0.5);
    
    doc.fontSize(12)
       .text(`ФИО: ${request.applicant.name}`)
       .text(`Должность: ${request.applicant.role}`)
       .text(`Email: ${request.applicant.email}`)
       .moveDown(1);

    // Разделительная линия
    doc.moveTo(50, doc.y)
       .lineTo(550, doc.y)
       .stroke()
       .moveDown(1.5);

    // ПОДПИСИ И ПЕЧАТИ
    doc.fontSize(14)
       .text('ПОДПИСИ И ПЕЧАТИ:', { underline: true })
       .moveDown(2);
    
    doc.fontSize(12)
       .text('___________________', 50, doc.y)
       .text('Механик', 50, doc.y + 20);
    
    if (request.mechanic) {
      doc.text(request.mechanic.name, 50, doc.y + 35);
    }
    
    doc.text('___________________', 300, doc.y - 15)
       .text('Заявитель', 300, doc.y + 5);
    
    doc.text(request.applicant.name, 300, doc.y + 20);
    
    doc.moveDown(3);
    
    doc.fontSize(10)
       .text('Примечания:', 50, doc.y)
       .text('1. Работы выполнены в полном объеме согласно заявке.', 50, doc.y + 15)
       .text('2. Качество выполненных работ подтверждается.', 50, doc.y + 30)
       .text('3. Претензий по выполненным работам не имеется.', 50, doc.y + 45);

    doc.moveDown(2);
    
    // ФУТЕР
    doc.fontSize(8)
       .text('Чек сгенерирован автоматически. Является подтверждением выполнения работ.', { align: 'center' })
       .text(`ID документа: ${request.id}-${Date.now()}`, { align: 'center' });

    // Завершаем документ
    doc.end();
    
    console.log('PDF чек успешно сгенерирован', { requestId: id });

  } catch (error) {
    console.error('Ошибка при генерации PDF чека', { 
      error: error.message, 
      requestId: req.params.id,
      stack: error.stack 
    });
    
    // Проверяем, не отправлен ли уже ответ
    if (!res.headersSent) {
      res.status(500).json({ error: 'Внутренняя ошибка сервера при генерации чека: ' + error.message });
    }
  }
});

// ==================== СЕРВЕР ====================
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});