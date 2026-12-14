from django.contrib import messages
from django.shortcuts import get_object_or_404, redirect,render
from django.db.models import Count

from .forms import IdeaForm
from .models import Idea

def ideas_list(request):
    ideas = Idea.objects.all()
    status = request.GET.get('status')
    if status:
        ideas = ideas.filter(status = status)
    return render(request, "ideas/index.html",{"ideas":ideas})

def idea_list(request):
    status = request.GET.get('status','').strip()

    all_ideas = Idea.objects.all()
    grouped = (
        all_ideas.values('status').annotate(total=Count('id'))
    )
    counts_by_status = {row['status']:row['total'] for row in grouped}

    status_counts = {
        "all":all_ideas.count(),
        "open":counts_by_status.get('open',0),
        "planned":counts_by_status.get('planned',0),
        "in_progress":counts_by_status.get('in_progress',0),
        "done":counts_by_status.get('done',0),
    }

    ideas = all_ideas.filter(status = status) if status else all_ideas 

    return render(
        request,
        'ideas/index.html',
        {
            "ideas":ideas,
            "status_counts":status_counts,
        },
    )

def idea_detail(request, pk):
    # idea = Idea.objects.get(pk=pk)
    idea = get_object_or_404(Idea, pk = pk)
    current = Idea.Status.values.index(idea.status)
    steps =[
        { "label":label, 'reached':index <=current, 'current': index == current }
        for index, label in enumerate(Idea.Status.labels)
    ]
    return render(request, 'ideas/detail.html',{'idea':idea,'steps':steps})

def idea_create(request):
    if request.method == 'POST':
        form = IdeaForm(request.POST)
        if form.is_valid():
            idea = form.save()
            messages.success(request, 'Idea submitted!')
            return redirect('idea_detail', pk = idea.pk)
    else:
        form = IdeaForm()
    return render(request, 'ideas/new.html', {'form':form})