import { http, HttpResponse } from 'msw';

export const handlers = [
  // 认证相关
  http.post('/api/auth/login', async ({ request }) => {
    const body: any = await request.json();
    if (body.email === 'test@example.com' && body.password === 'password') {
      return HttpResponse.json({
        success: true,
        data: {
          token: 'test-token-12345',
          user: {
            id: 'user-1',
            email: body.email,
            name: 'Test User',
          },
        },
      });
    }
    return HttpResponse.json(
      { success: false, error: 'Invalid credentials' },
      { status: 401 }
    );
  }),

  http.post('/api/auth/register', async ({ request }) => {
    const body: any = await request.json();
    return HttpResponse.json({
      success: true,
      data: {
        user: {
          id: 'user-new',
          email: body.email,
          name: body.name,
        },
      },
    }, { status: 201 });
  }),

  // 项目相关
  http.get('/api/projects', async () => {
    return HttpResponse.json({
      success: true,
      data: {
        projects: [
          {
            id: 'proj-1',
            name: 'Demo Project',
            description: 'Test project description',
            status: '进行中',
            priority: '高',
            progress: 50,
          },
        ],
        pagination: {
          page: 1,
          limit: 10,
          total: 1,
          pages: 1,
        },
      },
    });
  }),

  http.post('/api/projects', async ({ request }) => {
    const body: any = await request.json();
    return HttpResponse.json({
      success: true,
      data: {
        id: 'proj-new',
        ...body,
        status: body.status || '规划中',
        priority: body.priority || '中',
        progress: 0,
      },
      message: '项目创建成功',
    }, { status: 201 });
  }),

  http.get('/api/projects/:id', async ({ params }) => {
    const { id } = params;
    if (id === 'not-found') {
      return HttpResponse.json(
        { success: false, error: 'Project not found' },
        { status: 404 }
      );
    }
    return HttpResponse.json({
      success: true,
      data: {
        id,
        name: 'Test Project',
        description: 'Project description',
        status: '进行中',
        priority: '高',
      },
    });
  }),

  // 任务相关
  http.get('/api/tasks', async () => {
    return HttpResponse.json({
      success: true,
      data: [
        {
          id: 'task-1',
          name: 'Test Task',
          status: 'todo',
          priority: 'high',
        },
      ],
    });
  }),

  http.post('/api/tasks', async ({ request }) => {
    const body: any = await request.json();
    return HttpResponse.json({
      success: true,
      data: {
        id: 'task-new',
        ...body,
      },
    }, { status: 201 });
  }),

  // AI相关
  http.post('/api/ai/chat', async ({ request }) => {
    const body: any = await request.json();
    return HttpResponse.json({
      success: true,
      data: {
        response: '这是AI的回复内容',
        conversationId: 'conv-123',
      },
    });
  }),

  http.post('/api/ai/decompose', async ({ request }) => {
    const body: any = await request.json();
    return HttpResponse.json({
      success: true,
      data: {
        tasks: [
          { name: '任务1', description: '描述1', priority: 'high' },
          { name: '任务2', description: '描述2', priority: 'medium' },
        ],
      },
    });
  }),

  // 知识库相关
  http.get('/api/notebooks', async () => {
    return HttpResponse.json({
      success: true,
      data: [
        {
          id: 'nb-1',
          title: 'Test Notebook',
          content: '# Test Content',
        },
      ],
    });
  }),
];
